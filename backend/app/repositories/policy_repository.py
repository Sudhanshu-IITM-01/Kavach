from datetime import datetime

from sqlalchemy import select

from app.core.pagination import PageParams
from app.models import Member, Policy
from app.models.enums import PolicyStatus, PolicyType
from app.repositories.base import BaseRepository


class PolicyRepository(BaseRepository):
    def get(self, policy_id: int) -> Policy | None:
        return self._session.get(Policy, policy_id)

    def get_for_update(self, policy_id: int) -> Policy | None:
        return self._session.get(Policy, policy_id, with_for_update=True, populate_existing=True)

    def add(self, policy: Policy) -> Policy:
        self._session.add(policy)
        self._session.flush()
        return policy

    def has_active(self, member_id: int, policy_type: PolicyType, peril: str, now: datetime) -> bool:
        return self._session.scalar(select(Policy.id).where(
            Policy.member_id == member_id, Policy.type == policy_type, Policy.peril == peril,
            Policy.status == PolicyStatus.ACTIVE, Policy.expires_at > now).limit(1)) is not None

    def list_for_family(self, family_id: int, params: PageParams, member_id: int | None,
                        status: PolicyStatus | None) -> tuple[list[Policy], int]:
        query = select(Policy).join(Member, Member.id == Policy.member_id).where(Member.family_id == family_id)
        if member_id is not None:
            query = query.where(Policy.member_id == member_id)
        if status is not None:
            query = query.where(Policy.status == status)
        return self._page(query, params, Policy.created_at.desc(), Policy.id.desc())

    def active_weather_ids(self, district: str, peril: str) -> list[int]:
        """Ids only: each policy is then locked and re-checked one at a time by the payout step."""
        return list(self._session.scalars(select(Policy.id).where(
            Policy.type == PolicyType.WEATHER, Policy.status == PolicyStatus.ACTIVE, Policy.district == district,
            Policy.peril == peril).order_by(Policy.id)).all())

    def active_weather_areas(self) -> list[tuple[str, str]]:
        return [(d, p) for d, p in self._session.execute(select(Policy.district, Policy.peril).where(
            Policy.type == PolicyType.WEATHER, Policy.status == PolicyStatus.ACTIVE).distinct()).all()]

    def find_by_audio(self, filename: str) -> Policy | None:
        return self._session.scalars(select(Policy).where(Policy.tts_audio_path == filename)).first()

    def expire_due(self, now: datetime) -> int:
        due = self._session.scalars(select(Policy).where(
            Policy.status == PolicyStatus.ACTIVE, Policy.expires_at <= now)).all()
        for policy in due:
            policy.status = PolicyStatus.EXPIRED
        return len(due)
