import io
import warnings
from dataclasses import dataclass
from pathlib import PurePosixPath

from PIL import Image

from app.core.exceptions import FileTooLargeError, InvalidImageError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
# Pillow format -> (MIME type, stored extension). Many phone JPEGs report as MPO.
FORMATS = {
    "JPEG": ("image/jpeg", ".jpg"),
    "MPO": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}
EXIF_ORIENTATION = 0x0112


@dataclass(frozen=True)
class ImageInfo:
    mime_type: str
    extension: str
    width: int
    height: int


def inspect_image(filename: str, data: bytes, max_bytes: int, max_pixels: int) -> ImageInfo:
    """Validate by content. The client's Content-Type is ignored."""
    if PurePosixPath(filename).suffix.lower() not in ALLOWED_EXTENSIONS:
        raise InvalidImageError("Only JPG, PNG and WEBP files are supported")
    if not data:
        raise InvalidImageError("The file is empty")
    if len(data) > max_bytes:
        raise FileTooLargeError(f"Images must be {max_bytes // (1024 * 1024)} MB or smaller")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as image:
                if image.format not in FORMATS:
                    raise InvalidImageError("Only JPG, PNG and WEBP files are supported")
                width, height = image.size
                if width * height > max_pixels:
                    raise InvalidImageError(
                        f"Images must be {max_pixels // 1_000_000} megapixels or smaller"
                    )
                image_format = image.format
                image.load()  # full decode, so truncated or corrupt files are rejected
                orientation = image.getexif().get(EXIF_ORIENTATION, 1)
    except InvalidImageError:
        raise
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise InvalidImageError("The file is damaged or is not a supported image") from exc

    if orientation in (5, 6, 7, 8):  # rotated 90 degrees when displayed
        width, height = height, width
    mime_type, extension = FORMATS[image_format]
    return ImageInfo(mime_type, extension, width, height)
