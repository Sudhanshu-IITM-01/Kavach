from app.core.errors import AppError, ErrorCode
from app.models import Family
from app.repositories.family_repository import FamilyRepository


class FamilyService:
    def __init__(self, repository: FamilyRepository) -> None:
        self._repository = repository

    def get_family(self, family_id: int) -> Family:
        family = self._repository.get(family_id)
        if family is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        return family
