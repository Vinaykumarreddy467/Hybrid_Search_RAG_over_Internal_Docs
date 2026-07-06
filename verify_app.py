#!/usr/bin/env python3
import sys
import traceback

def main():
    print("=" * 60)
    print("           BACKEND CODEBASE SYNTAX AND IMPORT CHECK           ")
    print("=" * 60)
    
    # Add current directory to path just in case
    sys.path.insert(0, ".")
    
    steps = [
        ("Loading backend/config.py", "backend.config"),
        ("Loading backend/rag_engine.py", "backend.rag_engine"),
        ("Loading backend/main.py", "backend.main")
    ]
    
    has_errors = False
    for title, module_path in steps:
        print(f"[*] {title}...", end="", flush=True)
        try:
            # Dynamically import the module
            __import__(module_path)
            print(" [OK]")
        except Exception as e:
            print(" [FAILED]")
            print("\nError Details:")
            print("-" * 50)
            traceback.print_exc()
            print("-" * 50)
            has_errors = True
            
    print("=" * 60)
    if has_errors:
        print("Result: Verification FAILED. Please install missing libraries.")
        sys.exit(1)
    else:
        print("Result: Verification SUCCESSFUL! All backend modules imported successfully.")
        sys.exit(0)

if __name__ == "__main__":
    main()
