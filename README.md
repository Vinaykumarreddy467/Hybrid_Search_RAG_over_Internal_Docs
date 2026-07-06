# Hybrid Search RAG over Internal Docs

A premium, interactive web-based Single Page Application (SPA) designed to parse, index, search, and converse with technical documentation. It implements a custom Reciprocal Rank Fusion (RRF) Hybrid Search engine combining semantic (dense vector) and keyword (sparse BM25) retrievers.

The project is built on top of **FastAPI** (backend), a **vanilla HTML/JS/CSS glassmorphic UI** (frontend), and integrates state-of-the-art AI tools like **Docling** for layout-aware document extraction, **Chroma DB** for vector persistence, and **Hugging Face Inference Router** for embeddings and LLM completions.

---

## Key Features

1. **RAG Study Assistant (Chat)**: A modern chatbot interface that retrieves local knowledge context via custom hybrid search, and answers technical questions using LLMs (e.g., Qwen 3.6 27B) while automatically stripping reasoning tokens (`<think>`). Includes interactive source citation accordions.
2. **Hybrid Search Sandbox**: A dedicated inspector table displaying real-time RRF scoring breakdown (Semantic Rank/Score contribution vs. Keyword Rank/Score contribution vs. Combined Fused RRF Score) for any search query. Clicking on any chunk lets you review its full raw text and layout metadata.
3. **Interactive Weight Tuning**: Real-time sliders in the sidebar allow you to tune semantic and keyword search weights ($w_{semantic} + w_{keyword} = 1.0$) and the RRF smoothing constant ($c$) to immediately inspect ranking adjustments.
4. **Document Ingestion Console**: Drag-and-drop file uploader supporting `.pdf`, `.txt`, `.md`, and `.docx`. It displays real-time progression logs and progress trackers mirroring backend parsing steps (Docling conversion $\rightarrow$ text splitting $\rightarrow$ HF embedding calculation $\rightarrow$ Chroma DB persistence).
5. **System Config Settings**: Dynamic adjustment of chunk size, chunk overlap, embedding model, completion model, and Hugging Face API keys.

---

## File Structure

```text
Hybrid_Search_RAG_over_Internal_Docs/
├── backend/
│   ├── __init__.py
│   ├── config.py           # Configuration manager (.env and settings.json wrapper)
│   ├── main.py             # FastAPI routes (chat, search, settings, file upload)
│   └── rag_engine.py       # Core RAG pipeline (Docling, Text Splitters, Chroma, RRF, HF client)
├── frontend/
│   ├── app.js              # Client state, event listeners, API binding logic
│   ├── index.html          # Dashboard HTML structure, forms, and dialog modals
│   └── style.css           # Premium dark-mode layout and styling
├── .env                    # Local environment secrets (e.g. Hugging Face key)
├── README.md               # Setup and project documentation
├── requirements.txt        # Backend python dependencies
├── run.py                  # Main uvicorn server startup runner
├── settings.json           # Serialized runtime configuration
└── verify_app.py           # Imports & compilation checking script
```

---

## System Architecture

```
                    ┌────────────────────────────────────────┐
                    │               Web Browser              │
                    │   (Glassmorphic HTML/JS/CSS Frontend)  │
                    └────┬──────────────────────────────▲────┘
                         │                              │
          JSON Payload / File Ingestion            JSON Responses
                         │                              │
                    ▼──────────────────────────────┴────┐
                    │          FastAPI Backend           │
                    │       (backend/main.py:8000)       │
                    └────┬──────────────────────────────▲────┘
                         │                              │
            Ingestion & Query Processing          Retrieval / Answers
                         │                              │
                    ▼──────────────────────────────┴────┐
                    │            RAG Engine              │
                    │    (backend/rag_engine.py)         │
                    └────┬──────────────┬───────────────▲────┘
                         │              │               │
                         │              │               │
     Docling Parser ─────┘              │               └───── OpenAI Router Client
   (MD extraction & chunking)           │                    (RAG chat completion)
                                        │
                                        ▼
                         ┌──────────────────────────────┐
                         │   Hybrid Search Retrievers   │
                         ├──────────────────────────────┤
                         │  • Dense: Chroma DB          │
                         │  • Sparse: BM25 Retriever    │
                         │  • Score: Custom RRF Fusion  │
                         └──────────────────────────────┘
```

---

## Installation & Setup

### Prerequisites
- Python 3.10 or higher
- Hugging Face API Key (needed for embeddings and Qwen chat model router completions)

### Step 1: Clone or Open Project
Ensure your shell terminal working directory is located in the project root:
```bash
cd Hybrid_Search_RAG_over_Internal_Docs
```

### Step 2: Install Python Libraries
Create a virtual environment (optional but recommended) and install the packages listed in `requirements.txt`:
```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### Step 3: Run the Verification Check
Verify that all packages are installed correctly and compile:
```bash
python verify_app.py
```
*If everything is configured correctly, this should output: `Result: Verification SUCCESSFUL!`*

---

## Running the Application

Start the web application using the unified runner:
```bash
python run.py
```

This starts the FastAPI backend server on **`http://localhost:8000`** and mounts the static UI.

1. Open your web browser and go to **`http://localhost:8000`**.
2. Go to the **API Authentication** card in the sidebar, paste your Hugging Face API Key, and click **Save API Credentials**.
3. Navigate to the **Document Ingestion** tab and drag and drop your document (e.g. PDF, TXT) to split and index it.
4. Go to the **RAG Study Assistant** tab or **Hybrid Search Sandbox** tab to start querying your documents!
