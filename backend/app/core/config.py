from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str
    jwt_secret: SecretStr = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173"
    rate_limit_enabled: bool = True
    # Turn off on a public server: anyone who signs up can spend your OpenAI credit.
    allow_registration: bool = True
    log_level: str = "INFO"
    storage_dir: Path = BACKEND_DIR / "storage"
    max_upload_mb: int = 10
    max_image_pixels: int = 50_000_000
    openai_api_key: SecretStr | None = None
    openai_image_model: str = "gpt-image-2.6-sunburst"
    openai_image_quality: str = "high"
    openai_timeout_seconds: int = 300

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
