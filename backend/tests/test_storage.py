import pytest
from moto.server import ThreadedMotoServer

from app.core.config import Settings
from app.storage.s3 import S3Storage


@pytest.fixture(scope="module")
def endpoint():
    """A real S3 protocol server on localhost, so no cloud account is needed."""
    server = ThreadedMotoServer(port=0, verbose=False)
    server.start()
    yield "http://{}:{}".format(*server.get_host_and_port())
    server.stop()


def storage(endpoint, bucket="studio"):
    return S3Storage(bucket, "test", "test", endpoint, "us-east-1")


def test_s3_round_trip(endpoint):
    store = storage(endpoint)
    store.client.create_bucket(Bucket="studio")
    store.save("uploads/u/a.png", b"abc")
    assert store.read("uploads/u/a.png") == b"abc"
    store.delete("uploads/u/a.png")
    store.delete("uploads/u/a.png")  # deleting again is not an error
    with pytest.raises(FileNotFoundError):
        store.read("uploads/u/a.png")


def test_s3_failures_are_os_errors(endpoint):
    with pytest.raises(OSError):
        storage(endpoint, "no-such-bucket").save("k", b"x")


def test_settings_for_hosting():
    base = {"jwt_secret": "x" * 32, "_env_file": None}
    url = "postgres://u:p@host/db?sslmode=require"
    settings = Settings(database_url=url, storage_backend="local", **base)
    assert settings.database_url == "postgresql+psycopg://u:p@host/db?sslmode=require"
    with pytest.raises(ValueError, match="S3_BUCKET"):
        Settings(database_url=url, storage_backend="s3", s3_bucket=None, **base)
