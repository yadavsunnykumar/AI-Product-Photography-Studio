from app.core.config import get_settings
from app.storage.base import Storage
from app.storage.local import LocalStorage


def get_storage() -> Storage:
    return LocalStorage(get_settings().storage_dir)


__all__ = ["Storage", "get_storage"]
