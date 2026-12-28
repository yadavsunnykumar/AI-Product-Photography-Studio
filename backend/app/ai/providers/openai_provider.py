import base64
import logging

import openai

from app.ai.options import AspectRatio
from app.ai.providers.base import Capabilities, GenerationRequest, ProviderError, ProviderResult

logger = logging.getLogger("app")

# GPT Image 2.6 accepts custom sizes: edges in multiples of 16, ratio between 1:3 and 3:1.
SIZES = {
    AspectRatio.SQUARE: "1024x1024",
    AspectRatio.PORTRAIT_4_5: "1024x1280",
    AspectRatio.PORTRAIT_3_4: "1152x1536",
    AspectRatio.PORTRAIT_2_3: "1024x1536",
    AspectRatio.LANDSCAPE: "1536x864",
    AspectRatio.STORY: "864x1536",
}


class OpenAIImageProvider:
    name = "openai"
    capabilities = Capabilities(reference_image=True, masking=True, max_outputs=10)

    def __init__(self, client: openai.OpenAI, model: str, quality: str) -> None:
        self.client = client
        self.model = model
        self.quality = quality

    def generate(self, request: GenerationRequest) -> ProviderResult:
        try:
            response = self.client.images.edit(
                model=self.model,
                image=("product.png", request.reference_png, "image/png"),
                prompt=request.prompt,
                size=SIZES[request.aspect_ratio],
                quality=self.quality,
                n=request.count,
                output_format="png",
                safety_identifier=request.user_ref or openai.omit,
            )
        except openai.APIError as exc:
            logger.warning(
                "openai request failed: %s status=%s code=%s request_id=%s",
                type(exc).__name__,
                getattr(exc, "status_code", None),
                exc.code,
                getattr(exc, "request_id", None),
            )
            raise ProviderError(_friendly_message(exc)) from exc

        images = [base64.b64decode(item.b64_json) for item in response.data or [] if item.b64_json]
        if not images:
            raise ProviderError("The image service returned no image. Try again.")
        return ProviderResult(images=images, model=self.model)


def _friendly_message(exc: openai.APIError) -> str:
    if isinstance(exc, openai.APITimeoutError):
        return "The image service took too long to respond. Try again."
    if isinstance(exc, openai.APIConnectionError):
        return "Could not reach the image service. Check your connection and try again."
    if exc.code == "moderation_blocked":
        return "The image service's safety system rejected this request."
    if exc.code in ("insufficient_quota", "billing_hard_limit_reached"):
        return "The OpenAI account has no remaining credit. Check its billing page."
    if isinstance(exc, openai.RateLimitError):
        return "The image service is busy or rate limited. Wait a minute and try again."
    if isinstance(exc, openai.AuthenticationError):
        return "OpenAI rejected the API key. Check OPENAI_API_KEY in backend/.env."
    if isinstance(exc, openai.PermissionDeniedError):
        return "This OpenAI account cannot use the image model. It may need verification."
    if isinstance(exc, openai.NotFoundError):
        return "The configured image model was not found. Check OPENAI_IMAGE_MODEL."
    if isinstance(exc, openai.BadRequestError):
        return "The image service rejected the request. See the backend log for details."
    return "The image service had an error. Try again."
