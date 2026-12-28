from functools import lru_cache

from app.core.config import get_settings
from app.storage.base import Storage
from app.storage.local import LocalStorage
from app.storage.s3 import S3Storage


@lru_cache
def _s3_storage() -> S3Storage:
    settings = get_settings()
    return S3Storage(
        bucket=settings.s3_bucket,
        access_key_id=settings.s3_access_key_id.get_secret_value(),
        secret_access_key=settings.s3_secret_access_key.get_secret_value(),
        endpoint_url=settings.s3_endpoint_url,
        region=settings.s3_region,
    )


def get_storage() -> Storage:
    if get_settings().storage_backend == "s3":
        return _s3_storage()
    return LocalStorage(get_settings().storage_dir)


__all__ = ["Storage", "get_storage"]
