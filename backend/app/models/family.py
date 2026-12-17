from decimal import Decimal

from sqlalchemy import Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, IdMixin


class Family(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "families"
    name: Mapped[str] = mapped_column(String(120))
    district: Mapped[str] = mapped_column(String(80))
    preferred_language: Mapped[str] = mapped_column(String(10))
    safety_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("0"))
