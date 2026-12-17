from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import ReportStatus, Verdict


class RedFlag(BaseModel):
    quote: str
    reason: str


class CallSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_id: int
    verdict: Verdict
    scam_type: str | None
    scam_probability: float
    created_at: datetime


class CallOut(CallSummary):
    transcript: str
    language: str
    red_flags: list[RedFlag]
    explanation: str
    audio_file: str | None
    warning_audio_file: str | None


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    call_analysis_id: int
    complaint_text: str
    status: ReportStatus
    created_at: datetime
