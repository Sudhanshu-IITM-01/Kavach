from sqlalchemy import select

from app.core.pagination import PageParams
from app.models import Member, Payout, Policy
from app.repositories.base import BaseRepository


class PayoutRepository(BaseRepository):
    def add(self, payout: Payout) -> Payout:
        self._session.add(payout)
        self._session.flush()
        return payout

    def list_for_family(self, family_id: int, params: PageParams) -> tuple[list[Payout], int]:
        query = (select(Payout).join(Policy, Policy.id == Payout.policy_id)
                 .join(Member, Member.id == Policy.member_id).where(Member.family_id == family_id))
        return self._page(query, params, Payout.created_at.desc(), Payout.id.desc())

    def find_by_audio(self, filename: str) -> Payout | None:
        return self._session.scalars(select(Payout).where(Payout.tts_audio_path == filename)).first()
