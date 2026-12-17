"""Drafts a 1930 / cybercrime.gov.in complaint for a scam call. One draft per call: repeats return the same draft."""
from app.clients.prune_client import PruneClient
from app.core.errors import AppError, ErrorCode
from app.models import CallAnalysis, Member, ScamReport
from app.models.enums import ReportStatus
from app.repositories.scam_report_repository import ScamReportRepository
from app.services import prompts


class ComplaintService:
    def __init__(self, reports: ScamReportRepository, prune: PruneClient) -> None:
        self._reports = reports
        self._prune = prune

    def draft(self, call: CallAnalysis, member: Member) -> ScamReport:
        existing = self._reports.for_call(call.id)
        if existing is not None:
            return existing
        reply = self._prune.complete_json(
            prompts.COMPLAINT_SYSTEM,
            prompts.complaint_user_message(call.created_at.date().isoformat(), member.name, call.scam_type,
                                           call.red_flags, call.transcript),
            operation="complaint")
        text = reply.get("complaint")
        if not isinstance(text, str) or not text.strip():
            raise AppError(ErrorCode.LLM_PROVIDER_ERROR, "prune complaint: missing complaint text")
        report = self._reports.add(ScamReport(call_analysis_id=call.id, complaint_text=text.strip(),
                                              status=ReportStatus.DRAFT))
        self._reports.commit()
        return report
