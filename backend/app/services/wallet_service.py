"""Simulated wallet. The ledger is the balance; every change locks the family row so balances never race."""
from decimal import Decimal

from app.core.errors import AppError, ErrorCode
from app.models import Family, WalletTransaction
from app.models.enums import WalletTxType
from app.repositories.family_repository import FamilyRepository
from app.repositories.wallet_repository import WalletRepository


class WalletService:
    def __init__(self, families: FamilyRepository, ledger: WalletRepository, topup_max: int) -> None:
        self._families = families
        self._ledger = ledger
        self._topup_max = Decimal(topup_max)

    def balance(self, family_id: int) -> Decimal:
        return self._ledger.balance(family_id)

    def _locked(self, family_id: int) -> Family:
        family = self._families.get_for_update(family_id)
        if family is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        return family

    def debit_premium(self, family_id: int, amount: Decimal, policy_id: int) -> None:
        """Caller commits. Raises INSUFFICIENT_WALLET_BALANCE without writing anything."""
        self._locked(family_id)
        if self._ledger.balance(family_id) < amount:
            raise AppError(ErrorCode.INSUFFICIENT_WALLET_BALANCE)
        self._ledger.add(WalletTransaction(family_id=family_id, type=WalletTxType.PREMIUM, amount=-amount,
                                           reference_id=policy_id))

    def credit_payout(self, family_id: int, amount: Decimal, payout_id: int) -> None:
        """Caller commits."""
        self._locked(family_id)
        self._ledger.add(WalletTransaction(family_id=family_id, type=WalletTxType.PAYOUT, amount=amount,
                                           reference_id=payout_id))

    def topup(self, family_id: int, amount: Decimal) -> Decimal:
        if amount > self._topup_max:
            raise AppError(ErrorCode.WALLET_TOPUP_TOO_LARGE)
        self._locked(family_id)
        self._ledger.add(WalletTransaction(family_id=family_id, type=WalletTxType.TOPUP, amount=amount))
        self._ledger.commit()
        return self._ledger.balance(family_id)
