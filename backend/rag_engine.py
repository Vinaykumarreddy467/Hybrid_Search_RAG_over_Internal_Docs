import os
import uuid
from pathlib import Path
import numpy as np
from docling.document_converter import DocumentConverter
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from langchain_community.retrievers import BM25Retriever
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from huggingface_hub import InferenceClient
import openai

from backend.config import app_settings

class HFInferenceEmbeddings(Embeddings):
    def __init__(self, api_key: str, model_name: str):
        self.api_key = api_key
        self.model_name = model_name
        self.client = InferenceClient(provider="scaleway", api_key=api_key)

    def embed_documents(self, texts):
        try:
            result = self.client.feature_extraction(
                texts,
                model=self.model_name
            )
            # Ensure the output is converted to a list of lists of floats
            return np.array(result).tolist()
        except Exception as e:
            raise RuntimeError(f"Hugging Face feature extraction failed: {e}")

    def embed_query(self, text):
        # Wrap query in list for feature extraction API compatibility
        return self.embed_documents([text])[0]

# Global cache for retrievers
_vector_store = None
_keyword_retriever = None
_last_api_key = None
_last_persist_dir = None
_last_emb_model = None

def get_vector_store(force_reinit=False):
    global _vector_store, _last_api_key, _last_persist_dir, _last_emb_model
    
    api_key = app_settings.get("huggingface_api_key", "").strip()
    persist_dir = app_settings.get("persist_directory")
    emb_model = app_settings.get("embedding_model")
    
    if not api_key:
        return None
        
    # Check if we need to reinitialize due to configuration changes
    if (force_reinit or 
        _vector_store is None or 
        api_key != _last_api_key or 
        persist_dir != _last_persist_dir or 
        emb_model != _last_emb_model):
        
        embeddings = HFInferenceEmbeddings(api_key, emb_model)
        _vector_store = Chroma(
            collection_name="high_dim_collection",
            persist_directory=persist_dir,
            embedding_function=embeddings
        )
        
        _last_api_key = api_key
        _last_persist_dir = persist_dir
        _last_emb_model = emb_model
        
    return _vector_store

def get_keyword_retriever(force_rebuild=False):
    global _keyword_retriever
    
    if _keyword_retriever is None or force_rebuild:
        v_store = get_vector_store()
        if v_store is None:
            return None
            
        try:
            data = v_store.get()
            documents = data.get("documents", [])
            if documents:
                # Remove duplicates for BM25 construction
                unique_docs = list(set(documents))
                _keyword_retriever = BM25Retriever.from_texts(unique_docs)
                _keyword_retriever.k = 3
            else:
                _keyword_retriever = None
        except Exception as e:
            print(f"Error building keyword retriever: {e}")
            _keyword_retriever = None
            
    return _keyword_retriever

def get_db_status():
    v_store = get_vector_store()
    if v_store is None:
        return {"status": "unconfigured", "total_chunks": 0, "sources": []}
        
    try:
        data = v_store.get()
        ids = data.get("ids", [])
        metadatas = data.get("metadatas", [])
        
        sources = set()
        for meta in metadatas:
            if meta and "source" in meta:
                sources.add(meta["source"])
                
        return {
            "status": "configured" if app_settings.get("huggingface_api_key") else "api_key_missing",
            "total_chunks": len(ids),
            "sources": list(sources)
        }
    except Exception as e:
        return {"status": "error", "error": str(e), "total_chunks": 0, "sources": []}

def clear_database():
    global _vector_store, _keyword_retriever
    v_store = get_vector_store()
    if v_store is not None:
        try:
            # Delete all documents
            data = v_store.get()
            ids = data.get("ids", [])
            if ids:
                v_store.delete(ids=ids)
            _keyword_retriever = None
            return {"success": True, "message": "Vector store cleared successfully."}
        except Exception as e:
            return {"success": False, "message": f"Failed to clear vector store: {e}"}
    return {"success": False, "message": "Vector store not configured."}

def ingest_file(file_path: str):
    # 1. Convert file to Markdown using Docling
    converter = DocumentConverter()
    result = converter.convert(file_path)
    markdown_text = result.document.export_to_markdown()
    
    # 2. Split Markdown text into chunks
    chunk_size = int(app_settings.get("chunk_size", 900))
    chunk_overlap = int(app_settings.get("chunk_overlap", 150))
    
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", " ", ""]
    )
    chunks = splitter.split_text(markdown_text)
    
    if not chunks:
        return 0
        
    # 3. Add chunks to vector store
    v_store = get_vector_store()
    if v_store is None:
        raise ValueError("Vector store is not initialized. Please verify Hugging Face API key in Settings.")
        
    file_name = Path(file_path).name
    v_store.add_texts(
        texts=chunks,
        metadatas=[{"source": file_name}] * len(chunks),
        ids=[f"{file_name}_{uuid.uuid4().hex[:8]}_{i}" for i in range(len(chunks))]
    )
    
    # 4. Rebuild keyword retriever with the newly expanded vocabulary
    get_keyword_retriever(force_rebuild=True)
    
    return len(chunks)

def custom_hybrid_search(query: str, semantic_weight: float = None, keyword_weight: float = None, c: int = None):
    v_store = get_vector_store()
    if v_store is None:
        raise ValueError("Vector store is not configured. Please set Hugging Face API key in Settings.")
        
    if semantic_weight is None:
        semantic_weight = float(app_settings.get("semantic_weight", 0.5))
    if keyword_weight is None:
        keyword_weight = float(app_settings.get("keyword_weight", 0.5))
    if c is None:
        c = int(app_settings.get("rrf_c", 60))
        
    # Fetch results from semantic pipeline (K=3 matches notebook)
    semantic_retriever = v_store.as_retriever(search_kwargs={"k": 3})
    semantic_docs = semantic_retriever.invoke(query)
    
    # Fetch results from keyword pipeline
    keyword_retriever = get_keyword_retriever()
    keyword_docs = keyword_retriever.invoke(query) if keyword_retriever else []
    
    details = {}
    
    # Score semantic results
    for rank, doc in enumerate(semantic_docs):
        content = doc.page_content
        source = doc.metadata.get("source", "unknown") if doc.metadata else "unknown"
        if content not in details:
            details[content] = {
                "content": content,
                "source": source,
                "semantic_rank": rank + 1,
                "semantic_score": semantic_weight * (1.0 / (rank + 1 + c)),
                "keyword_rank": None,
                "keyword_score": 0.0,
                "rrf_score": 0.0
            }
        else:
            details[content]["semantic_rank"] = rank + 1
            details[content]["semantic_score"] = semantic_weight * (1.0 / (rank + 1 + c))
            
    # Score keyword results
    for rank, doc in enumerate(keyword_docs):
        content = doc.page_content
        source = doc.metadata.get("source", "unknown") if doc.metadata else "unknown"
        if content not in details:
            details[content] = {
                "content": content,
                "source": source,
                "semantic_rank": None,
                "semantic_score": 0.0,
                "keyword_rank": rank + 1,
                "keyword_score": keyword_weight * (1.0 / (rank + 1 + c)),
                "rrf_score": 0.0
            }
        else:
            details[content]["keyword_rank"] = rank + 1
            details[content]["keyword_score"] = keyword_weight * (1.0 / (rank + 1 + c))
            
    # Combine scores
    for item in details.values():
        item["rrf_score"] = item["semantic_score"] + item["keyword_score"]
        
    # Sort descending by RRF score
    sorted_items = sorted(details.values(), key=lambda x: x["rrf_score"], reverse=True)
    
    # Convert back to standard LangChain Documents for RAG pipeline compatibility
    sorted_docs = [
        Document(page_content=item["content"], metadata={"source": item["source"]})
        for item in sorted_items
    ]
    
    return sorted_docs, sorted_items

def get_rag_completion(query: str, semantic_weight: float = None, keyword_weight: float = None, c: int = None):
    api_key = app_settings.get("huggingface_api_key", "").strip()
    if not api_key:
        raise ValueError("Hugging Face API key is missing. Please set it in Settings.")
        
    # 1. Fetch relevant context docs using custom hybrid search
    retrieved_docs, rrf_details = custom_hybrid_search(
        query, 
        semantic_weight=semantic_weight, 
        keyword_weight=keyword_weight, 
        c=c
    )
    
    if not retrieved_docs:
        return "No documents found in the database. Please upload documents first.", []
        
    # 2. Join the content of top 3 docs (matching the notebook)
    context_text = "\n\n---\n\n".join([doc.page_content for doc in retrieved_docs[:3]])
    
    # 3. Create OpenAI client with the HF router endpoint
    client = openai.OpenAI(
        base_url=app_settings.get("openai_api_base"),
        api_key=api_key,
    )
    
    # 4. Construct system prompt
    prompt_template = f"""You are a helpful engineering study assistant. Use the internal notes context provided below to answer the user's question accurately. 
If the answer cannot be found in the context, state that you don't know based on the provided notes.

Internal Notes Context:
{context_text}

Question: {query}
Answer:"""

    try:
        completion = client.chat.completions.create(
            model=app_settings.get("completion_model"),
            messages=[
                {
                    "role": "user",
                    "content": prompt_template
                }
            ],
        )
        
        raw_content = completion.choices[0].message.content
        
        # Strip out model's internal thinking <think>...</think> tags if present (matching notebook)
        if "</think>" in raw_content:
            clean_response = raw_content.split("</think>")[-1].strip()
        else:
            clean_response = raw_content.strip()
            
        return clean_response, rrf_details[:3]
    except Exception as e:
        raise RuntimeError(f"Chat completion failed: {e}")
