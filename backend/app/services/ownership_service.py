"""Checks that the current user belongs to the family being accessed."""
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import User

log = get_logger("ownership")


class OwnershipService:
    def ensure_family_access(self, user: User, family_id: int) -> None:
        if user.family_id is None or user.family_id != family_id:
            log.warning("forbidden_family_access", user_id=user.id, family_id=family_id)
            raise AppError(ErrorCode.AUTH_FORBIDDEN)
