"""Application settings loaded from environment variables."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql+psycopg2://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


class Settings:
    def __init__(self) -> None:
        self.environment: str = os.getenv("ENVIRONMENT", "development")
        self.database_url: str = _normalize_database_url(
            os.getenv("DATABASE_URL", "sqlite:///./agrosmart.db")
        )
        self.secret_key: str = os.getenv(
            "SECRET_KEY", "dev-only-change-me-in-production-please-set-SECRET_KEY"
        )
        self.algorithm: str = "HS256"
        self.access_token_expire_minutes: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
        )
        self.refresh_token_expire_days: int = int(
            os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "30")
        )
        self.cors_origins: list[str] = [
            origin.strip()
            for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
            if origin.strip()
        ]
        self.openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
        self.openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.disease_model_path: str = os.getenv("DISEASE_MODEL_PATH", "")
        upload_dir = os.getenv("UPLOAD_DIR", "")
        if upload_dir:
            path = Path(upload_dir)
            self.upload_dir: Path = path if path.is_absolute() else BACKEND_DIR / path
        else:
            self.upload_dir = BACKEND_DIR / "uploads"

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


settings = Settings()
