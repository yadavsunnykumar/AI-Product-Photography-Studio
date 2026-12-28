"""Turns a stored PNG into the file the seller downloads."""

import io
from enum import StrEnum

from PIL import Image


class DownloadFormat(StrEnum):
    PNG = "png"
    JPEG = "jpg"


def to_format(png: bytes, fmt: DownloadFormat) -> tuple[bytes, str]:
    if fmt == DownloadFormat.PNG:
        return png, "image/png"
    with Image.open(io.BytesIO(png)) as image:
        profile = image.info.get("icc_profile")
        rgba = image.convert("RGBA")
    # JPEG has no transparency, so place the picture on white.
    flat = Image.new("RGB", rgba.size, "white")
    flat.paste(rgba, mask=rgba.getchannel("A"))
    out = io.BytesIO()
    flat.save(out, "JPEG", quality=95, subsampling=0, icc_profile=profile)
    return out.getvalue(), "image/jpeg"
