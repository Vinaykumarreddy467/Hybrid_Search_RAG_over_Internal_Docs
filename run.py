#!/usr/bin/env python3
import os
import socket
import sys


def get_available_port(start_port=8000, host="127.0.0.1"):
    """Return the first free port starting from start_port."""
    port = start_port
    while True:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind((host, port))
                return port
            except OSError:
                port += 1


def verify_dependencies():
    print("=" * 60)
    print("         HYBRID SEARCH RAG SYSTEM - RUNNER STARTUP         ")
    print("=" * 60)
    
    missing = []
    libs = {
        "fastapi": "FastAPI Web Server framework",
        "uvicorn": "ASGI Server implementation",
        "docling": "Docling Document Converter",
        "langchain": "LangChain core components",
        "langchain_chroma": "LangChain Chroma integration",
        "langchain_community": "LangChain community components",
        "huggingface_hub": "Hugging Face Hub SDK",
        "openai": "OpenAI Python SDK",
        "dotenv": "dotenv environment parser",
        "rank_bm25": "rank-bm25 keyword search implementation"
    }
    
    for lib, desc in libs.items():
        try:
            __import__(lib)
        except ImportError:
            missing.append((lib, desc))
            
    if missing:
        print("\n[WARNING] Some required dependencies are not installed in this environment:")
        for lib, desc in missing:
            print(f"  - {lib} ({desc})")
        print("\nPlease run the following command to install the missing libraries:")
        print("  pip install -r requirements.txt\n")
        print("=" * 60)
        # We don't hard exit so that users who use custom environments can still attempt execution
    else:
        print("[SUCCESS] All core library dependencies are installed!")

    # Check for HuggingFace key
    hf_key = os.environ.get("HUGGINGFACE_API_KEY") or os.getenv("HUGGINGFACE_API_KEY")
    if hf_key:
        print("[SUCCESS] Found HUGGINGFACE_API_KEY environment variable.")
    else:
        print("[INFO] No HUGGINGFACE_API_KEY detected in env. You can configure it inside the UI settings panel.")
    print("=" * 60 + "\n")

if __name__ == "__main__":
    verify_dependencies()
    
    import uvicorn

    port = get_available_port(8000)

    print(f"Starting server on http://localhost:{port} ...")

    print("Press Ctrl+C to stop the application server.\n")

    try:
        uvicorn.run("backend.main:app", host="127.0.0.1", port=port, reload=True)
        print("\nServer stopped. Goodbye!")
    except Exception as e:
        print(f"\n[ERROR] Failed to start uvicorn: {e}")
        sys.exit(1)
