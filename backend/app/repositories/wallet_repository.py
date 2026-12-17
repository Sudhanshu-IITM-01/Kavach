from decimal import Decimal

from sqlalchemy import func, select

from app.core.pagination import PageParams
from app.models import WalletTransaction
from app.repositories.base import BaseRepository


class WalletRepository(BaseRepository):
    """The ledger is the wallet: the balance is the sum of signed amounts (debits are negative)."""

    def balance(self, family_id: int) -> Decimal:
        total = self._session.scalar(select(func.coalesce(func.sum(WalletTransaction.amount), 0)).where(
            WalletTransaction.family_id == family_id))
        return Decimal(total)

    def add(self, tx: WalletTransaction) -> WalletTransaction:
        self._session.add(tx)
        self._session.flush()
        return tx

    def list_for_family(self, family_id: int, params: PageParams) -> tuple[list[WalletTransaction], int]:
        query = select(WalletTransaction).where(WalletTransaction.family_id == family_id)
        return self._page(query, params, WalletTransaction.created_at.desc(), WalletTransaction.id.desc())
