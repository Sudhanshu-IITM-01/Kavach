"""Scam Shield pipeline: upload -> speech-to-text -> risk model -> red flags from Prune -> spoken warning -> saved.
All or nothing: if any step fails, stored files are removed and nothing is written."""
import re
import time
from dataclasses import dataclass
from decimal import Decimal

from app.clients.ffmpeg_client import FfmpegClient, wav_seconds
from app.clients.prune_client import PruneClient
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import CallAnalysis, User
from app.models.enums import Verdict
from app.repositories.call_analysis_repository import CallAnalysisRepository
from app.repositories.family_repository import FamilyRepository
from app.schemas.risk import CallRisk
from app.services import prompts
from app.services.audio_storage_service import AudioStorageService
from app.services.member_service import MemberService
from app.services.risk_service import RiskService
from app.services.safety_score_service import SafetyScoreService
from app.services.voice_service import TTS_LANGUAGE, VoiceService

log = get_logger("scam_shield")
MAX_RED_FLAGS = 5
_SPACE = re.compile(r"\s+")


@dataclass(frozen=True)
class Explanation:
    red_flags: list[dict]
    explanation: str
    spoken_warning: str


def _normalise(text: str) -> str:
    return _SPACE.sub(" ", text).strip().casefold()


def grounded_red_flags(raw: object, transcript: str) -> list[dict]:
    """Keep only flags whose quote really appears in the transcript, so the AI cannot invent evidence."""
    if not isinstance(raw, list):
        return []
    haystack = _normalise(transcript)
    flags: list[dict] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        quote, reason = item.get("quote"), item.get("reason")
        if isinstance(quote, str) and isinstance(reason, str) and quote.strip() and reason.strip():
            if _normalise(quote) in haystack:
                flags.append({"quote": quote.strip(), "reason": reason.strip()})
    return flags[:MAX_RED_FLAGS]


def grounded_demands(raw: object, transcript: str) -> list[dict]:
    """Caller demands from Prune's check, kept only with a known kind and a quote found in the transcript."""
    if not isinstance(raw, list):
        return []
    haystack = _normalise(transcript)
    return [{"quote": item["quote"].strip(), "kind": item["kind"]} for item in raw
            if isinstance(item, dict) and item.get("kind") in prompts.DEMAND_KINDS
            and isinstance(item.get("quote"), str) and item["quote"].strip()
            and _normalise(item["quote"]) in haystack]


# A suspicious call in which the caller asks for money or a secret code is treated as a scam.
SCAM_DEMAND_KINDS = frozenset({"money", "secret_code"})


def checked_verdict(model_verdict: Verdict, demand_kinds: set[str]) -> Verdict:
    """Second check on the model, which over-flags everyday calls on real transcripts.
    No demand a fraudster makes: drop one level. SUSPICIOUS plus a money or secret-code demand: SCAM."""
    if not demand_kinds:
        return {Verdict.SCAM: Verdict.SUSPICIOUS, Verdict.SUSPICIOUS: Verdict.SAFE}.get(model_verdict, model_verdict)
    if model_verdict == Verdict.SUSPICIOUS and demand_kinds & SCAM_DEMAND_KINDS:
        return Verdict.SCAM
    return model_verdict


@dataclass
class ScamShieldService:
    members: MemberService
    families: FamilyRepository
    calls: CallAnalysisRepository
    storage: AudioStorageService
    ffmpeg: FfmpegClient
    voice: VoiceService
    risk: RiskService
    prune: PruneClient
    safety: SafetyScoreService
    max_seconds: int

    def analyze(self, user: User, member_id: int, data: bytes | None) -> CallAnalysis:
        member = self.members.get_owned(user, member_id)
        family = self.families.get(member.family_id)
        if family is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        audio, kind = self.storage.validate(data)
        started = time.perf_counter()
        upload = self.storage.save(audio, kind)
        warning_file: str | None = None
        try:
            wav = self.ffmpeg.to_wav(upload.path)
            if wav_seconds(wav) > self.max_seconds:
                raise AppError(ErrorCode.AUDIO_TOO_LONG)
            transcript = self.voice.transcribe(wav)
            if not transcript.text:
                raise AppError(ErrorCode.AUDIO_NO_SPEECH)
            model_risk = self.risk.score_call(transcript.text)
            risk = self._checked(transcript.text, model_risk)
            explained = self._explain(transcript.text, risk, family.preferred_language)
            warning_file = self.storage.save(self.voice.speak(explained.spoken_warning, family.preferred_language),
                                             "wav").filename
            call = self.calls.add(CallAnalysis(
                member_id=member.id, audio_path=upload.filename, transcript=transcript.text,
                language=transcript.language[:10], scam_probability=Decimal(str(round(risk.scam_probability, 4))),
                scam_type=risk.scam_type, red_flags=explained.red_flags, explanation=explained.explanation,
                verdict=risk.verdict, tts_audio_path=warning_file))
            if risk.verdict == Verdict.SCAM:
                self.safety.record_scam_caught(family)
            self.calls.commit()
        except Exception:
            self.calls.rollback()
            self.storage.delete(upload.filename)
            self.storage.delete(warning_file)
            raise
        log.info("call_analyzed", call_id=call.id, verdict=risk.verdict.value, model_verdict=model_risk.verdict.value,
                 scam_type=risk.scam_type,
                 red_flags=len(explained.red_flags), language=transcript.language,
                 latency_ms=round((time.perf_counter() - started) * 1000))
        return call

    def _checked(self, transcript: str, risk: CallRisk) -> CallRisk:
        if risk.verdict == Verdict.SAFE:
            return risk
        reply = self.prune.complete_json(prompts.CHECK_SYSTEM, prompts.check_user_message(transcript),
                                         operation="check")
        kinds = {d["kind"] for d in grounded_demands(reply.get("demands"), transcript)}
        verdict = checked_verdict(risk.verdict, kinds)
        if verdict == risk.verdict:
            return risk
        return risk.model_copy(update={"verdict": verdict, "scam_type": None if verdict == Verdict.SAFE
                                       else risk.scam_type})

    def _explain(self, transcript: str, risk: CallRisk, family_language: str) -> Explanation:
        spoken_language = TTS_LANGUAGE.get(family_language, "hi-IN")
        reply = self.prune.complete_json(
            prompts.EXPLAIN_SYSTEM,
            prompts.explain_user_message(transcript, risk.verdict.value, risk.scam_type, family_language,
                                         spoken_language),
            operation="explain")
        explanation, spoken = reply.get("explanation"), reply.get("spoken_warning")
        if not isinstance(explanation, str) or not explanation.strip() or not isinstance(spoken, str) \
                or not spoken.strip():
            raise AppError(ErrorCode.LLM_PROVIDER_ERROR, "prune explain: missing explanation or spoken_warning")
        flags = [] if risk.verdict == Verdict.SAFE else grounded_red_flags(reply.get("red_flags"), transcript)
        return Explanation(red_flags=flags, explanation=explanation.strip(), spoken_warning=spoken.strip())
