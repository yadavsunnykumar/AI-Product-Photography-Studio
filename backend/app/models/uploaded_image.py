import uuid

from sqlalchemy import BigInteger, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, UUIDMixin


class UploadedImage(UUIDMixin, CreatedAtMixin, Base):
    __tablename__ = "uploaded_images"

    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255))
    storage_url: Mapped[str] = mapped_column(Text)
    file_type: Mapped[str] = mapped_column(String(64))
    file_size: Mapped[int] = mapped_column(BigInteger)
    image_width: Mapped[int]
    image_height: Mapped[int]

    project: Mapped["Project"] = relationship(back_populates="uploaded_images")  # noqa: F821
    generated_images: Mapped[list["GeneratedImage"]] = relationship(  # noqa: F821
        back_populates="uploaded_image", cascade="all, delete-orphan", passive_deletes=True
    )
