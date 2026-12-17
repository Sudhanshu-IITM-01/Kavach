from decimal import Decimal

from sqlalchemy import ForeignKey, Integer, Numeric
from sqlalchemy.orm import Mapped, mapped_column

from app.models._types import pg_enum
from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import WalletTxType


class WalletTransaction(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "wallet_transactions"
    family_id: Mapped[int] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    type: Mapped[WalletTxType] = mapped_column(pg_enum(WalletTxType, "wallet_tx_type"))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    reference_id: Mapped[int | None] = mapped_column(Integer)
