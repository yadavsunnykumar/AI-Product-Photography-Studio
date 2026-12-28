import uuid
from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin
from app.models.enums import GenerationStatus, sql_in


class GeneratedImage(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "generated_images"
    __table_args__ = (
        CheckConstraint(sql_in("status", GenerationStatus), name="status"),
        Index(None, "project_id", "created_at"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    uploaded_image_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("uploaded_images.id", ondelete="CASCADE"), index=True
    )
    provider: Mapped[str] = mapped_column(String(64))
    generation_style: Mapped[str] = mapped_column(String(64))
    prompt: Mapped[str] = mapped_column(Text)
    # Empty until the provider returns an image
    storage_url: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        String(16), default=GenerationStatus.PENDING, server_default=GenerationStatus.PENDING
    )
    error_message: Mapped[str | None] = mapped_column(Text)
    model: Mapped[str | None] = mapped_column(String(64))
    settings: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    image_width: Mapped[int | None]
    image_height: Mapped[int | None]
    file_type: Mapped[str | None] = mapped_column(String(64))
    file_size: Mapped[int | None] = mapped_column(BigInteger)
    # Set when the seller has checked the result against the original. Downloads need it.
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    project: Mapped["Project"] = relationship(back_populates="generated_images")  # noqa: F821
    uploaded_image: Mapped["UploadedImage"] = relationship(  # noqa: F821
        back_populates="generated_images"
    )
