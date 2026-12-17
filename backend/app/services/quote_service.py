"""Weather Cover and Scam-Loss Cover quotes: voice or text -> details (Prune) -> rule-based price or refusal ->
fixed wording in the family's language -> spoken reply (Gnani) -> saved as a quoted or refused policy."""
import tempfile
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

from app.clients.ffmpeg_client import FfmpegClient, wav_seconds
from app.clients.prune_client import PruneClient
from app.clients.weather_client import TIMEZONE, WeatherClient
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import Family, Member, Policy, User
from app.models.enums import PolicyStatus, PolicyType, RefusalReason
from app.repositories.family_repository import FamilyRepository
from app.repositories.policy_repository import PolicyRepository
from app.services import prompts, quote_text
from app.services.audio_storage_service import AudioStorageService
from app.services.member_service import MemberService
from app.services.pricing_service import SCAM_PERIL, Price, PricingService
from app.services.voice_service import VoiceService

log = get_logger("quote")


def current_month() -> int:
    """Month in Odisha now: weekly cover is priced for the season it starts in."""
    return datetime.now(ZoneInfo(TIMEZONE)).month
_REQUIRED = ("policy_type", "peril", "coverage_amount", "weekly_income")


@dataclass(frozen=True)
class QuoteRequest:
    policy_type: PolicyType
    peril: str
    coverage: Decimal
    weekly_income: Decimal


def parse_request(reply: dict) -> QuoteRequest:
    """Prune's extraction, checked. Anything missing or malformed means the family must say it again."""
    policy_type, peril = reply.get("policy_type"), reply.get("peril")
    coverage, income = reply.get("coverage_amount"), reply.get("weekly_income")
    valid_type = policy_type in (PolicyType.WEATHER.value, PolicyType.SCAM_LOSS.value)
    if policy_type == PolicyType.SCAM_LOSS.value:
        peril = SCAM_PERIL
    numbers_ok = all(isinstance(v, int | float) and not isinstance(v, bool) and v > 0 for v in (coverage, income))
    if not valid_type or not isinstance(peril, str) or not peril.strip() or not numbers_ok:
        missing = [k for k in _REQUIRED if reply.get(k) in (None, "")]
        raise AppError(ErrorCode.QUOTE_DETAILS_MISSING, f"missing or invalid: {missing or 'values'}")
    return QuoteRequest(policy_type=PolicyType(policy_type), peril=peril.strip().lower(),
                        coverage=Decimal(round(coverage)), weekly_income=Decimal(round(income)))


@dataclass
class QuoteService:
    members: MemberService
    families: FamilyRepository
    policies: PolicyRepository
    pricing: PricingService
    weather: WeatherClient
    prune: PruneClient
    voice: VoiceService
    ffmpeg: FfmpegClient
    storage: AudioStorageService
    term_days: int
    imminent_days: int
    max_seconds: int

    def quote(self, user: User, member_id: int, text: str | None, audio: bytes | None) -> Policy:
        member = self.members.get_owned(user, member_id)
        family = self.families.get(member.family_id)
        if family is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        if (text is None or not text.strip()) == (not audio):
            raise AppError(ErrorCode.QUOTE_INPUT_MISSING)
        request_text = text.strip() if text and text.strip() else self._transcribe(audio)
        reply = self.prune.complete_json(prompts.QUOTE_EXTRACT_SYSTEM, prompts.quote_user_message(request_text),
                                         operation="quote_extract")
        request = parse_request(reply)
        policy, message = self._decide(member, family, request)
        audio_file = self.storage.save(self.voice.speak(message.spoken, family.preferred_language), "wav").filename
        try:
            policy.tts_audio_path = audio_file
            self.policies.add(policy)
            self.policies.commit()
        except Exception:
            self.policies.rollback()
            self.storage.delete(audio_file)
            raise
        log.info("policy_quoted", policy_id=policy.id, type=policy.type.value, peril=policy.peril,
                 status=policy.status.value, refusal=policy.refusal_reason)
        return policy

    def _transcribe(self, audio: bytes | None) -> str:
        data, kind = self.storage.validate(audio)
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / f"request.{kind}"
            source.write_bytes(data)
            wav = self.ffmpeg.to_wav(source)
        if wav_seconds(wav) > self.max_seconds:
            raise AppError(ErrorCode.AUDIO_TOO_LONG)
        transcript = self.voice.transcribe(wav)
        if not transcript.text:
            raise AppError(ErrorCode.AUDIO_NO_SPEECH)
        return transcript.text

    def _decide(self, member: Member, family: Family, request: QuoteRequest) -> tuple[Policy, quote_text.Message]:
        district, peril, now = family.district, request.peril, datetime.now(UTC)
        refusal = self.pricing.area_refusal(request.policy_type, district, peril)
        if refusal is None and self.policies.has_active(member.id, request.policy_type, peril, now):
            refusal = RefusalReason.DUPLICATE_ACTIVE_POLICY
        price: Price | None = None
        if refusal is None:
            price = self.pricing.price(request.policy_type, district, peril, member.occupation, request.coverage,
                                       request.weekly_income, family.safety_score, current_month())
            refusal = price.refusal
        trigger = None
        if request.policy_type == PolicyType.WEATHER and refusal is None:
            trigger = self.pricing.trigger(peril).model_dump()
            if self._imminent(district, peril):
                refusal = RefusalReason.EVENT_IMMINENT
        message = self._message(family, request, price, refusal, trigger)
        policy = Policy(
            member_id=member.id, type=request.policy_type, peril=peril, district=district,
            coverage_amount=request.coverage, weekly_income=request.weekly_income, occupation=member.occupation,
            weekly_premium=price.premium if price else Decimal(0), discount_pct=price.discount_pct if price else 0,
            trigger_threshold=trigger or {}, status=PolicyStatus.REFUSED if refusal else PolicyStatus.QUOTED,
            refusal_reason=refusal.value if refusal else None, quote_text=message.text)
        return policy, message

    def _imminent(self, district: str, peril: str) -> bool:
        trigger, place = self.pricing.trigger(peril), self.pricing.config.districts[district]
        days = self.weather.daily_forecast(place.lat, place.lon, [trigger.field], self.imminent_days)
        return any((day.values[trigger.field] or 0) >= trigger.threshold for day in days)

    def _message(self, family: Family, request: QuoteRequest, price: Price | None, refusal: RefusalReason | None,
                 trigger: dict | None) -> quote_text.Message:
        language = family.preferred_language
        if refusal is None and price is not None:
            return quote_text.quote(language, request.peril, int(request.coverage), int(price.premium),
                                    float(price.discount_pct), self.term_days, trigger, family.district)
        return quote_text.refusal(
            language, refusal or RefusalReason.PERIL_NOT_COVERED, peril=request.peril, district=family.district,
            coverage=int(request.coverage), income=int(request.weekly_income),
            premium=int(price.premium) if price else 0, max_coverage=int(price.max_coverage) if price else 0,
            covered_perils=list(self.pricing.config.triggers))
