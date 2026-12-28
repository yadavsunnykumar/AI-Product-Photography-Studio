import logging

from app.storage import Storage

logger = logging.getLogger("app")


def delete_files(storage: Storage, keys: list[str]) -> None:
    """Call after the rows are committed: a failure leaves an unused file, not a broken record."""
    for key in keys:
        try:
            storage.delete(key)
        except OSError:
            logger.exception("could not delete a stored file")
