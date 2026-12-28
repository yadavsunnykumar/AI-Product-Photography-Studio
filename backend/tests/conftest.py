import os
import tempfile
from pathlib import Path

import pytest
from dotenv import load_dotenv
from sqlalchemy.engine import make_url

BACKEND = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND / ".env")

TEST_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://studio:studio@localhost:5432/studio_test"
)
if not (make_url(TEST_URL).database or "").endswith("_test"):
    raise RuntimeError("TEST_DATABASE_URL must point to a database whose name ends in _test")

# Set before the app is imported so tests never touch the development database.
os.environ["DATABASE_URL"] = TEST_URL
os.environ["JWT_SECRET"] = "test-secret-that-is-at-least-32-characters"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
# Tests must never reach OpenAI with a real key from .env.
os.environ["OPENAI_API_KEY"] = "test-key-not-real"
os.environ["OPENAI_BASE_URL"] = "http://127.0.0.1:9/v1"
os.environ["MAX_UPLOAD_MB"] = "1"
os.environ["STORAGE_BACKEND"] = "local"
os.environ["STORAGE_DIR"] = tempfile.mkdtemp(prefix="studio-test-storage-")

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal, engine  # noqa: E402
from app.core.rate_limit import limiter  # noqa: E402
from app.main import app  # noqa: E402

limiter.enabled = False


@pytest.fixture(scope="session", autouse=True)
def schema():
    config = Config(BACKEND / "alembic.ini")
    config.attributes["database_url"] = TEST_URL
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables(schema):
    yield
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE users CASCADE"))


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def make_user(client):
    def _make(email: str = "asha@example.com") -> dict[str, str]:
        response = client.post(
            "/api/v1/auth/register",
            json={"full_name": "Asha Rao", "email": email, "password": "correct-horse-9"},
        )
        assert response.status_code == 201, response.text
        return {"Authorization": f"Bearer {response.json()['data']['access_token']}"}

    return _make
