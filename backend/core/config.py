import os

class Settings:
    PROJECT_NAME: str = "CodeMate API"
    VERSION: str = "0.1.0"
    API_PREFIX: str = "/api"
    
    # Ollama Configuration
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "llama3")

    # Personalization & Language Settings
    SKILL_LEVEL: str = os.getenv("CODEMATE_SKILL_LEVEL", "beginner")  # beginner | intermediate | advanced
    LANGUAGE_PREF: str = os.getenv("CODEMATE_LANGUAGE_PREF", "auto")    # auto | en | hi
    FALLBACK_ON_FAILURE: bool = os.getenv("CODEMATE_FALLBACK_ON_FAILURE", "true").lower() == "true"

settings = Settings()
