import os
import tempfile
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Query, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.config import app_settings
from backend.rag_engine import (
    get_db_status,
    clear_database,
    ingest_file,
    custom_hybrid_search,
    get_rag_completion,
    get_keyword_retriever
)

# Initialize keyword retriever on startup
try:
    get_keyword_retriever()
except Exception as e:
    print(f"Startup: Warning initializing keyword retriever: {e}")

app = FastAPI(title="Hybrid Search RAG over Internal Docs")

# Enable CORS for development flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models for request bodies
class SettingsUpdate(BaseModel):
    huggingface_api_key: Optional[str] = None
    embedding_model: Optional[str] = None
    completion_model: Optional[str] = None
    openai_api_base: Optional[str] = None
    chunk_size: Optional[int] = None
    chunk_overlap: Optional[int] = None
    semantic_weight: Optional[float] = None
    keyword_weight: Optional[float] = None
    rrf_c: Optional[int] = None

class ChatRequest(BaseModel):
    query: str
    semantic_weight: Optional[float] = None
    keyword_weight: Optional[float] = None
    rrf_c: Optional[int] = None

@app.get("/api/status")
def api_status():
    """Retrieve the current database status and settings configuration."""
    status = get_db_status()
    settings = app_settings.get_all()
    # Mask key for frontend safety
    masked_key = ""
    raw_key = settings.get("huggingface_api_key", "")
    if raw_key:
        masked_key = raw_key[:6] + "..." + raw_key[-4:] if len(raw_key) > 10 else "******"
        
    return {
        "status": status,
        "settings": {**settings, "huggingface_api_key": masked_key, "has_api_key": bool(raw_key)}
    }

@app.post("/api/settings")
def api_update_settings(updates: SettingsUpdate):
    """Update system settings (weights, API key, models, etc.)"""
    # Filter out None values
    clean_updates = {k: v for k, v in updates.dict().items() if v is not None}
    
    # Save the updated configurations
    updated = app_settings.update(clean_updates)
    
    # Return masked representation of configuration
    masked_key = ""
    raw_key = updated.get("huggingface_api_key", "")
    if raw_key:
        masked_key = raw_key[:6] + "..." + raw_key[-4:] if len(raw_key) > 10 else "******"
        
    return {
        "success": True,
        "settings": {**updated, "huggingface_api_key": masked_key, "has_api_key": bool(raw_key)}
    }

@app.post("/api/upload")
async def api_upload_file(file: UploadFile = File(...)):
    """Upload a document and parse it using Docling and LangChain."""
    if not app_settings.get("huggingface_api_key"):
        raise HTTPException(
            status_code=400, 
            detail="Hugging Face API key is missing. Please configure it in Settings first."
        )
        
    try:
        # Save upload to a secure temporary file
        suffix = os.path.splitext(file.filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_path = temp_file.name

        try:
            # Process and ingest the document chunks
            num_chunks = ingest_file(temp_path)
            return {
                "success": True, 
                "filename": file.filename, 
                "chunks": num_chunks,
                "message": f"Successfully parsed and stored {num_chunks} chunks."
            }
        finally:
            # Always clean up temp file
            if os.path.exists(temp_path):
                os.remove(temp_path)
                
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to ingest file: {str(e)}")

@app.post("/api/clear")
def api_clear_db():
    """Clear all documents and chunks from the Chroma vector store."""
    result = clear_database()
    if not result["success"]:
        raise HTTPException(status_code=500, detail=result["message"])
    return result

@app.get("/api/search")
def api_search(
    query: str,
    semantic_weight: Optional[float] = Query(None),
    keyword_weight: Optional[float] = Query(None),
    rrf_c: Optional[int] = Query(None)
):
    """Perform a custom Hybrid Search with live RRF scoring visualization."""
    if not query:
        raise HTTPException(status_code=400, detail="Query string cannot be empty.")
        
    try:
        _, rrf_details = custom_hybrid_search(
            query,
            semantic_weight=semantic_weight,
            keyword_weight=keyword_weight,
            c=rrf_c
        )
        return {"success": True, "results": rrf_details}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat")
def api_chat(req: ChatRequest):
    """Get a RAG response to a natural language query using custom Hybrid Search."""
    if not req.query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
        
    try:
        response, sources = get_rag_completion(
            req.query,
            semantic_weight=req.semantic_weight,
            keyword_weight=req.keyword_weight,
            c=req.rrf_c
        )
        return {
            "success": True,
            "response": response,
            "sources": sources
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Mount Frontend files - This must be at the very bottom
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
else:
    print(f"Warning: Frontend directory '{frontend_dir}' not found. UI files will not be served.")
