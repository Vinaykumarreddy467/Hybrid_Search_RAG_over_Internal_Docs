import os
import json
from pathlib import Path
from dotenv import load_dotenv, set_key

# Define paths
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
SETTINGS_JSON_PATH = BASE_DIR / "settings.json"

# Load environment variables
load_dotenv(dotenv_path=ENV_PATH)

DEFAULT_SETTINGS = {
    "embedding_model": "Qwen/Qwen3-Embedding-8B",
    "completion_model": "Qwen/Qwen3.6-27B:featherless-ai",
    "openai_api_base": "https://router.huggingface.co/v1",
    "chunk_size": 900,
    "chunk_overlap": 150,
    "semantic_weight": 0.5,
    "keyword_weight": 0.5,
    "rrf_c": 60,
    "persist_directory": str(BASE_DIR / "hybrid_search_db"),
}

class AppSettings:
    def __init__(self):
        self.settings = DEFAULT_SETTINGS.copy()
        self.load()

    def load(self):
        # Load from settings.json if exists
        if SETTINGS_JSON_PATH.exists():
            try:
                with open(SETTINGS_JSON_PATH, "r") as f:
                    saved = json.load(f)
                    self.settings.update(saved)
            except Exception as e:
                print(f"Error loading settings.json: {e}")
        
        # Load Hugging Face API Key from env
        self.settings["huggingface_api_key"] = os.getenv("HUGGINGFACE_API_KEY", "")

    def get(self, key, default=None):
        return self.settings.get(key, default)

    def get_all(self):
        # Make sure key is fresh from environment if set externally
        self.settings["huggingface_api_key"] = os.getenv("HUGGINGFACE_API_KEY", "")
        return self.settings

    def update(self, new_settings):
        # Handle Hugging Face key in .env
        if "huggingface_api_key" in new_settings:
            hf_key = new_settings.pop("huggingface_api_key")
            self.settings["huggingface_api_key"] = hf_key
            # Write to .env file
            try:
                set_key(str(ENV_PATH), "HUGGINGFACE_API_KEY", hf_key)
                os.environ["HUGGINGFACE_API_KEY"] = hf_key
            except Exception as e:
                print(f"Error writing to .env: {e}")
                
        # Update JSON-serializable settings
        self.settings.update(new_settings)
        
        # Save JSON configuration (except API key for security)
        json_settings = {k: v for k, v in self.settings.items() if k != "huggingface_api_key"}
        try:
            with open(SETTINGS_JSON_PATH, "w") as f:
                json.dump(json_settings, f, indent=4)
        except Exception as e:
            print(f"Error writing settings.json: {e}")
            
        return self.get_all()

# Singleton settings instance
app_settings = AppSettings()
