from dataclasses import dataclass
from typing import Protocol

from app.ai.options import AspectRatio


@dataclass(frozen=True)
class Capabilities:
    reference_image: bool
    masking: bool
    max_outputs: int


@dataclass(frozen=True)
class GenerationRequest:
    reference_png: bytes
    prompt: str
    aspect_ratio: AspectRatio
    count: int = 1
    user_ref: str | None = None  # opaque id for the provider's abuse monitoring


@dataclass(frozen=True)
class ProviderResult:
    images: list[bytes]
    model: str


class ProviderError(Exception):
    """`message` is shown to the user, so it must not contain provider internals."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class ImageProvider(Protocol):
    name: str
    model: str
    capabilities: Capabilities

    def generate(self, request: GenerationRequest) -> ProviderResult: ...
