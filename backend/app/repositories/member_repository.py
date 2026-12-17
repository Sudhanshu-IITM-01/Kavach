from sqlalchemy import func, select

from app.core.pagination import PageParams
from app.models import Member
from app.repositories.base import BaseRepository


class MemberRepository(BaseRepository):
    def get(self, member_id: int) -> Member | None:
        return self._session.get(Member, member_id)

    def add(self, member: Member) -> Member:
        self._session.add(member)
        self._session.flush()
        return member

    def list_for_family(self, family_id: int, params: PageParams) -> tuple[list[Member], int]:
        base = select(Member).where(Member.family_id == family_id)
        total = self._session.scalar(select(func.count()).select_from(base.subquery())) or 0
        items = self._session.scalars(base.order_by(Member.id).offset(params.offset).limit(params.page_size)).all()
        return list(items), total
