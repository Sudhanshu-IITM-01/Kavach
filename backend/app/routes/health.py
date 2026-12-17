from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import health_controller
from app.core.database import get_db
from app.schemas.health import HealthStatus

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthStatus)
def health(session: Annotated[Session, Depends(get_db)]) -> HealthStatus:
    return health_controller.get_health(session)
