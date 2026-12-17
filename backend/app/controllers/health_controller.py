from sqlalchemy.orm import Session

from app.repositories.health_repository import HealthRepository
from app.schemas.health import HealthStatus
from app.services.health_service import HealthService


def get_health(session: Session) -> HealthStatus:
    return HealthService(HealthRepository(session)).check()
