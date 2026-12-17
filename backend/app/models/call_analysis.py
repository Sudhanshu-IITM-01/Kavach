from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models._types import pg_enum
from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import Verdict


class CallAnalysis(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "call_analyses"
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id", ondelete="CASCADE"), index=True)
    audio_path: Mapped[str | None] = mapped_column(String(255))  # null once purged (AUDIO_RETENTION_DAYS)
    transcript: Mapped[str] = mapped_column(Text)
    language: Mapped[str] = mapped_column(String(10))
    scam_probability: Mapped[Decimal] = mapped_column(Numeric(5, 4))
    scam_type: Mapped[str | None] = mapped_column(String(60))
    red_flags: Mapped[list] = mapped_column(JSONB)
    explanation: Mapped[str] = mapped_column(Text)
    verdict: Mapped[Verdict] = mapped_column(pg_enum(Verdict, "verdict"))
    tts_audio_path: Mapped[str | None] = mapped_column(String(255))
