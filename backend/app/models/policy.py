from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models._types import pg_enum
from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import PolicyStatus, PolicyType


class Policy(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "policies"
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id", ondelete="CASCADE"), index=True)
    type: Mapped[PolicyType] = mapped_column(pg_enum(PolicyType, "policy_type"))
    peril: Mapped[str] = mapped_column(String(40))
    coverage_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    weekly_premium: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    discount_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    trigger_threshold: Mapped[dict] = mapped_column(JSONB)
    status: Mapped[PolicyStatus] = mapped_column(pg_enum(PolicyStatus, "policy_status"), index=True)
    refusal_reason: Mapped[str | None] = mapped_column(Text)
    district: Mapped[str] = mapped_column(String(80), index=True)
    weekly_income: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    occupation: Mapped[str | None] = mapped_column(String(80))
    quote_text: Mapped[str] = mapped_column(Text)
    tts_audio_path: Mapped[str | None] = mapped_column(String(255))
    activated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
