"""Builds the Scam Shield services for a request and maps models to response schemas."""
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import Session

from app.clients.ffmpeg_client import FfmpegClient
from app.clients.gnani_client import GnaniClient
from app.clients.prune_client import PruneClient
from app.clients.risk_model_client import RiskModelClient
from app.core.config import Settings
from app.core.errors import AppError, ErrorCode
from app.core.pagination import Page, PageParams
from app.models import CallAnalysis, User
from app.models.enums import Verdict
from app.repositories.call_analysis_repository import CallAnalysisRepository
from app.repositories.family_repository import FamilyRepository
from app.repositories.member_repository import MemberRepository
from app.repositories.payout_repository import PayoutRepository
from app.repositories.policy_repository import PolicyRepository
from app.repositories.scam_report_repository import ScamReportRepository
from app.schemas.call import CallOut, CallSummary, ReportOut
from app.services.audio_storage_service import AudioStorageService
from app.services.complaint_service import ComplaintService
from app.services.member_service import MemberService
from app.services.ownership_service import OwnershipService
from app.services.risk_service import RiskService
from app.services.safety_score_service import SafetyScoreService
from app.services.scam_shield_service import ScamShieldService
from app.services.voice_service import VoiceService


@dataclass(frozen=True)
class Providers:
    gnani: GnaniClient
    prune: PruneClient
    risk_model: RiskModelClient
    ffmpeg: FfmpegClient


def storage(settings: Settings) -> AudioStorageService:
    return AudioStorageService(settings.AUDIO_STORAGE_DIR, settings.AUDIO_MAX_BYTES, settings.AUDIO_ALLOWED_TYPES)


def _members(session: Session) -> MemberService:
    return MemberService(MemberRepository(session), OwnershipService())


def to_call_out(call: CallAnalysis) -> CallOut:
    return CallOut(id=call.id, member_id=call.member_id, verdict=call.verdict, scam_type=call.scam_type,
                   scam_probability=float(call.scam_probability), created_at=call.created_at,
                   transcript=call.transcript, language=call.language, red_flags=call.red_flags,
                   explanation=call.explanation, audio_file=call.audio_path, warning_audio_file=call.tts_audio_path)


def analyze(member_id: int, data: bytes | None, user: User, session: Session, settings: Settings,
            providers: Providers) -> CallOut:
    service = ScamShieldService(
        members=_members(session), families=FamilyRepository(session), calls=CallAnalysisRepository(session),
        storage=storage(settings), ffmpeg=providers.ffmpeg,
        voice=VoiceService(providers.gnani, settings.STT_CHUNK_SECONDS),
        risk=RiskService(providers.risk_model, settings.SCAM_THRESHOLD, settings.SUSPICIOUS_THRESHOLD),
        prune=providers.prune, safety=SafetyScoreService(settings.SAFETY_SCORE_PER_SCAM, settings.SAFETY_SCORE_MAX),
        max_seconds=settings.AUDIO_MAX_SECONDS)
    return to_call_out(service.analyze(user, member_id, data))


def _owned_call(call_id: int, user: User, session: Session) -> CallAnalysis:
    call = CallAnalysisRepository(session).get(call_id)
    if call is None:
        raise AppError(ErrorCode.CALL_NOT_FOUND)
    _members(session).get_owned(user, call.member_id)
    return call


def get_call(call_id: int, user: User, session: Session) -> CallOut:
    return to_call_out(_owned_call(call_id, user, session))


def list_calls(user: User, session: Session, params: PageParams, member_id: int | None,
               verdict: Verdict | None = None) -> Page[CallSummary]:
    if user.family_id is None:
        raise AppError(ErrorCode.FAMILY_NOT_FOUND)
    if member_id is not None:
        _members(session).get_owned(user, member_id)
    items, total = CallAnalysisRepository(session).list_for_family(user.family_id, params, member_id, verdict)
    return Page[CallSummary].build([CallSummary.model_validate(c) for c in items], params, total)


def report(call_id: int, user: User, session: Session, prune: PruneClient) -> ReportOut:
    call = _owned_call(call_id, user, session)
    member = _members(session).get_owned(user, call.member_id)
    return ReportOut.model_validate(ComplaintService(ScamReportRepository(session), prune).draft(call, member))


def audio_path(file_id: str, user: User, session: Session, settings: Settings) -> Path:
    """A file is served only to the family that owns the call, quote or payout it belongs to."""
    _members(session).get_owned(user, _audio_owner(file_id, session))
    return storage(settings).path_for(file_id)


def _audio_owner(file_id: str, session: Session) -> int:
    """The member id behind a stored audio file."""
    call = CallAnalysisRepository(session).find_by_audio(file_id)
    if call is not None:
        return call.member_id
    policies = PolicyRepository(session)
    policy = policies.find_by_audio(file_id)
    if policy is not None:
        return policy.member_id
    payout = PayoutRepository(session).find_by_audio(file_id)
    paid_policy = policies.get(payout.policy_id) if payout is not None else None
    if paid_policy is None:
        raise AppError(ErrorCode.AUDIO_NOT_FOUND)
    return paid_policy.member_id
