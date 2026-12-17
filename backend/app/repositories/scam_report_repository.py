from sqlalchemy import select

from app.models import ScamReport
from app.repositories.base import BaseRepository


class ScamReportRepository(BaseRepository):
    def for_call(self, call_analysis_id: int) -> ScamReport | None:
        return self._session.scalars(select(ScamReport).where(
            ScamReport.call_analysis_id == call_analysis_id).order_by(ScamReport.id)).first()

    def add(self, report: ScamReport) -> ScamReport:
        self._session.add(report)
        self._session.flush()
        return report
