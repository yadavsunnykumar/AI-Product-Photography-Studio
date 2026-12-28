import openai

from app.ai.providers.base import ImageProvider
from app.ai.providers.openai_provider import OpenAIImageProvider
from app.core.config import get_settings
from app.core.exceptions import ProviderNotConfiguredError


def get_provider() -> ImageProvider:
    """Add other providers (Replicate, self-hosted) here; services only see ImageProvider."""
    settings = get_settings()
    key = settings.openai_api_key.get_secret_value() if settings.openai_api_key else ""
    if not key:
        raise ProviderNotConfiguredError("Image generation is not set up: add OPENAI_API_KEY")
    client = openai.OpenAI(
        api_key=key,
        timeout=settings.openai_timeout_seconds,
        max_retries=0,  # an automatic retry after a timeout could bill the same image twice
    )
    return OpenAIImageProvider(client, settings.openai_image_model, settings.openai_image_quality)
