from sqlalchemy.exc import SQLAlchemyError

from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.repositories.health_repository import HealthRepository
from app.schemas.health import HealthStatus

log = get_logger("health")


class HealthService:
    def __init__(self, repository: HealthRepository) -> None:
        self._repository = repository

    def check(self) -> HealthStatus:
        try:
            self._repository.ping()
        except SQLAlchemyError as exc:
            log.error("database_unreachable", error_type=type(exc).__name__)
            raise AppError(ErrorCode.DATABASE_UNAVAILABLE) from exc
        return HealthStatus(status="ok", database="ok")
