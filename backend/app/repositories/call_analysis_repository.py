from datetime import datetime

from sqlalchemy import func, or_, select

from app.core.pagination import PageParams
from app.models import CallAnalysis, Member
from app.models.enums import Verdict
from app.repositories.base import BaseRepository


class CallAnalysisRepository(BaseRepository):
    def get(self, call_id: int) -> CallAnalysis | None:
        return self._session.get(CallAnalysis, call_id)

    def add(self, call: CallAnalysis) -> CallAnalysis:
        self._session.add(call)
        self._session.flush()
        return call

    def list_for_family(self, family_id: int, params: PageParams,
                        member_id: int | None = None,
                        verdict: Verdict | None = None) -> tuple[list[CallAnalysis], int]:
        base = select(CallAnalysis).join(Member, Member.id == CallAnalysis.member_id).where(
            Member.family_id == family_id)
        if member_id is not None:
            base = base.where(CallAnalysis.member_id == member_id)
        if verdict is not None:
            base = base.where(CallAnalysis.verdict == verdict)
        total = self._session.scalar(select(func.count()).select_from(base.subquery())) or 0
        items = self._session.scalars(
            base.order_by(CallAnalysis.created_at.desc(), CallAnalysis.id.desc())
            .offset(params.offset).limit(params.page_size)).all()
        return list(items), total

    def find_by_audio(self, filename: str) -> CallAnalysis | None:
        return self._session.scalars(select(CallAnalysis).where(
            or_(CallAnalysis.audio_path == filename, CallAnalysis.tts_audio_path == filename))).first()

    def with_audio_before(self, cutoff: datetime) -> list[CallAnalysis]:
        return list(self._session.scalars(select(CallAnalysis).where(
            CallAnalysis.audio_path.is_not(None), CallAnalysis.created_at < cutoff)).all())
