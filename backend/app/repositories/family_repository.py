
from app.models import Family
from app.repositories.base import BaseRepository


class FamilyRepository(BaseRepository):
    def get(self, family_id: int) -> Family | None:
        return self._session.get(Family, family_id)

    def get_for_update(self, family_id: int) -> Family | None:
        """Locks the family row until commit: wallet debits and credits for one family run one at a time."""
        return self._session.get(Family, family_id, with_for_update=True)

    def add(self, family: Family) -> Family:
        self._session.add(family)
        self._session.flush()
        return family
