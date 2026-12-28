from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator, model_validator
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
    # "local" keeps files on disk. "s3" is for any S3-compatible store (Supabase, R2, AWS).
    storage_backend: Literal["local", "s3"] = "local"
    s3_endpoint_url: str | None = None
    s3_region: str = "auto"
    s3_bucket: str | None = None
    s3_access_key_id: SecretStr | None = None
    s3_secret_access_key: SecretStr | None = None

    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, url: str) -> str:
        """Hosted databases hand out postgresql:// URLs, which would select another driver."""
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url

    @model_validator(mode="after")
    def check_s3(self):
        if self.storage_backend == "s3":
            needed = ("s3_bucket", "s3_access_key_id", "s3_secret_access_key")
            missing = [name.upper() for name in needed if not getattr(self, name)]
            if missing:
                raise ValueError(f"STORAGE_BACKEND=s3 also needs {', '.join(missing)}")
        return self

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
