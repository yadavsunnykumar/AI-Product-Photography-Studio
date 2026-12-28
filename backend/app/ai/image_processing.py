import io

from PIL import Image, ImageCms, ImageOps

MAX_REFERENCE_EDGE = 2048


def prepare_reference(data: bytes) -> bytes:
    """Make a copy that is safe to send out: upright, sRGB, resized, without EXIF or GPS data."""
    with Image.open(io.BytesIO(data)) as source:
        image = ImageOps.exif_transpose(source)
        has_alpha = image.mode in ("RGBA", "LA") or "transparency" in image.info
        mode = "RGBA" if has_alpha else "RGB"
        profile = image.info.get("icc_profile")
        converted = None
        if profile and image.mode in ("RGB", "RGBA", "CMYK"):
            # Phones often shoot in Display P3; without conversion product colours shift.
            try:
                converted = ImageCms.profileToProfile(
                    image,
                    ImageCms.ImageCmsProfile(io.BytesIO(profile)),
                    ImageCms.createProfile("sRGB"),
                    outputMode=mode,
                )
            except (ImageCms.PyCMSError, OSError):
                converted = None
        image = converted or image.convert(mode)
        image.thumbnail((MAX_REFERENCE_EDGE, MAX_REFERENCE_EDGE), Image.Resampling.LANCZOS)
        image.info = {}
        buffer = io.BytesIO()
        image.save(buffer, "PNG")
        return buffer.getvalue()
