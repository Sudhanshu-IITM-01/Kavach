from sqlalchemy.orm import Session

from app.models import User
from app.repositories.family_repository import FamilyRepository
from app.repositories.wallet_repository import WalletRepository
from app.schemas.family import FamilyOut, FamilyWithWalletOut
from app.services.family_service import FamilyService
from app.services.ownership_service import OwnershipService


def get_family(family_id: int, user: User, session: Session) -> FamilyWithWalletOut:
    family = FamilyService(FamilyRepository(session)).get_family(family_id)
    OwnershipService().ensure_family_access(user, family.id)
    balance = WalletRepository(session).balance(family.id)
    return FamilyWithWalletOut(**FamilyOut.model_validate(family).model_dump(), wallet_balance=float(balance))
