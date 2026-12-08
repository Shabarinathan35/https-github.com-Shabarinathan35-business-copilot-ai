from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./copilot.db"
    jwt_secret: str = "change-me-in-production"
    jwt_expire_minutes: int = 60 * 12
    # Open-source LLM served locally by Ollama (https://ollama.com, MIT)
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b-instruct"
    # OpenAI-compatible cloud API (e.g. Groq, Gemini, OpenRouter free tiers)
    openai_base_url: str = "https://api.groq.com/openai/v1"
    openai_api_key: str = ""
    openai_model: str = "llama-3.3-70b-versatile"
    llm_provider: str = "ollama"  # "ollama" | "openai" | "fake"
    sql_row_limit: int = 200
    monthly_question_limit: int = 500


settings = Settings()
