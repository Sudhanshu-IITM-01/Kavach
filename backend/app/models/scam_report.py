from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models._types import pg_enum
from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import ReportStatus


class ScamReport(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "scam_reports"
    call_analysis_id: Mapped[int] = mapped_column(ForeignKey("call_analyses.id", ondelete="CASCADE"), index=True)
    complaint_text: Mapped[str] = mapped_column(Text)
    status: Mapped[ReportStatus] = mapped_column(pg_enum(ReportStatus, "report_status"))
