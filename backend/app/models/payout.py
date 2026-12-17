from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, IdMixin


class Payout(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "payouts"
    __table_args__ = (UniqueConstraint("policy_id", "trigger_event_id", name="uq_payout_policy_event"),)
    policy_id: Mapped[int] = mapped_column(ForeignKey("policies.id", ondelete="CASCADE"), index=True)
    trigger_event_id: Mapped[int] = mapped_column(ForeignKey("trigger_events.id", ondelete="CASCADE"))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    tts_audio_path: Mapped[str | None] = mapped_column(String(255))
