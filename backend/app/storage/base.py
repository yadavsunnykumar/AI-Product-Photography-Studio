from typing import Protocol


class Storage(Protocol):
    """Object storage addressed by key. An S3 adapter only needs these three methods."""

    def save(self, key: str, data: bytes) -> None: ...

    def read(self, key: str) -> bytes:
        """Raise FileNotFoundError if the key does not exist."""
        ...

    def delete(self, key: str) -> None:
        """Deleting a missing key is not an error."""
        ...
