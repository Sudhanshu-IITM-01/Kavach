from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import families_controller
from app.core.database import get_db
from app.middleware.auth import CurrentUser
from app.schemas.family import FamilyWithWalletOut

router = APIRouter(prefix="/families", tags=["families"])


@router.get("/{family_id}", response_model=FamilyWithWalletOut)
def get_family(family_id: int, user: CurrentUser, session: Annotated[Session, Depends(get_db)]) -> FamilyWithWalletOut:
    return families_controller.get_family(family_id, user, session)
