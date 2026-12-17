"""Builds the Weather Cover services per request and maps models to response schemas."""
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy.orm import Session

from app.clients.ffmpeg_client import FfmpegClient
from app.clients.gnani_client import GnaniClient
from app.clients.prune_client import PruneClient
from app.clients.weather_client import WeatherClient
from app.controllers.calls_controller import storage
from app.core.config import Settings
from app.core.errors import AppError, ErrorCode
from app.core.pagination import Page, PageParams
from app.core.pricing_config import PricingConfig
from app.models import User
from app.models.enums import PolicyStatus
from app.repositories.family_repository import FamilyRepository
from app.repositories.member_repository import MemberRepository
from app.repositories.payout_repository import PayoutRepository
from app.repositories.policy_repository import PolicyRepository
from app.repositories.trigger_repository import TriggerRepository
from app.repositories.wallet_repository import WalletRepository
from app.schemas.policy import (
    BalanceOut,
    EvaluateOut,
    PayoutOut,
    PolicyOut,
    TriggerResultOut,
    WalletTxOut,
)
from app.services.member_service import MemberService
from app.services.ownership_service import OwnershipService
from app.services.payout_service import PayoutService
from app.services.policy_service import PolicyService
from app.services.pricing_service import PricingService
from app.services.quote_service import QuoteService
from app.services.trigger_service import TriggerResult, TriggerService
from app.services.voice_service import VoiceService
from app.services.wallet_service import WalletService


@dataclass(frozen=True)
class Context:
    session: Session
    settings: Settings
    pricing_config: PricingConfig


def _members(session: Session) -> MemberService:
    return MemberService(MemberRepository(session), OwnershipService())


def _pricing(ctx: Context) -> PricingService:
    s = ctx.settings
    return PricingService(ctx.pricing_config, s.SAFETY_DISCOUNT_MAX_PCT, s.SAFETY_DISCOUNT_PCT_PER_POINT,
                          s.MAX_COVER_WEEKS_OF_INCOME, s.MAX_PREMIUM_PCT_OF_INCOME)


def _wallet(ctx: Context) -> WalletService:
    return WalletService(FamilyRepository(ctx.session), WalletRepository(ctx.session), ctx.settings.WALLET_TOPUP_MAX)


def _policies(ctx: Context) -> PolicyService:
    return PolicyService(_members(ctx.session), PolicyRepository(ctx.session), _wallet(ctx),
                         ctx.settings.POLICY_TERM_DAYS)


def quote(ctx: Context, user: User, member_id: int, text: str | None, audio: bytes | None, gnani: GnaniClient,
          prune: PruneClient, weather: WeatherClient, ffmpeg: FfmpegClient) -> PolicyOut:
    s = ctx.settings
    service = QuoteService(
        members=_members(ctx.session), families=FamilyRepository(ctx.session),
        policies=PolicyRepository(ctx.session), pricing=_pricing(ctx), weather=weather, prune=prune,
        voice=VoiceService(gnani, s.STT_CHUNK_SECONDS), ffmpeg=ffmpeg, storage=storage(s),
        term_days=s.POLICY_TERM_DAYS, imminent_days=s.IMMINENT_FORECAST_DAYS, max_seconds=s.AUDIO_MAX_SECONDS)
    return PolicyOut.model_validate(service.quote(user, member_id, text, audio))


def activate(ctx: Context, user: User, policy_id: int) -> PolicyOut:
    return PolicyOut.model_validate(_policies(ctx).activate(user, policy_id))


def get_policy(ctx: Context, user: User, policy_id: int) -> PolicyOut:
    return PolicyOut.model_validate(_policies(ctx).get_owned(user, policy_id))


def list_policies(ctx: Context, user: User, params: PageParams, member_id: int | None,
                  status: PolicyStatus | None) -> Page[PolicyOut]:
    items, total = _policies(ctx).list_for_family(user, params, member_id, status)
    return Page[PolicyOut].build([PolicyOut.model_validate(p) for p in items], params, total)


def _triggers(ctx: Context, gnani: GnaniClient, weather: WeatherClient) -> TriggerService:
    payout = PayoutService(
        policies=PolicyRepository(ctx.session), payouts=PayoutRepository(ctx.session),
        members=MemberRepository(ctx.session), families=FamilyRepository(ctx.session), wallet=_wallet(ctx),
        voice=VoiceService(gnani, ctx.settings.STT_CHUNK_SECONDS), storage=storage(ctx.settings))
    return TriggerService(pricing=_pricing(ctx), weather=weather, triggers=TriggerRepository(ctx.session),
                          policies=PolicyRepository(ctx.session), payout=payout,
                          simulation_enabled=ctx.settings.TRIGGER_SIMULATION_ENABLED)


def _result_out(result: TriggerResult) -> TriggerResultOut:
    return TriggerResultOut(district=result.district, peril=result.peril, source=result.source, value=result.value,
                            threshold=result.threshold, unit=result.unit, met=result.met,
                            event_id=result.event.id if result.event else None,
                            payouts=[PayoutOut.model_validate(p) for p in result.payouts])


def simulate(ctx: Context, district: str, peril: str, value: float | None, gnani: GnaniClient,
             weather: WeatherClient) -> TriggerResultOut:
    return _result_out(_triggers(ctx, gnani, weather).simulate(district, peril, value))


def evaluate(ctx: Context, gnani: GnaniClient, weather: WeatherClient) -> EvaluateOut:
    return EvaluateOut(results=[_result_out(r) for r in _triggers(ctx, gnani, weather).evaluate()])


def _family_id(user: User) -> int:
    if user.family_id is None:
        raise AppError(ErrorCode.FAMILY_NOT_FOUND)
    return user.family_id


def list_payouts(ctx: Context, user: User, params: PageParams) -> Page[PayoutOut]:
    items, total = PayoutRepository(ctx.session).list_for_family(_family_id(user), params)
    return Page[PayoutOut].build([PayoutOut.model_validate(p) for p in items], params, total)


def list_transactions(ctx: Context, user: User, family_id: int, params: PageParams) -> Page[WalletTxOut]:
    OwnershipService().ensure_family_access(user, family_id)
    items, total = WalletRepository(ctx.session).list_for_family(family_id, params)
    return Page[WalletTxOut].build([WalletTxOut.model_validate(t) for t in items], params, total)


def topup(ctx: Context, user: User, amount: int) -> BalanceOut:
    family_id = _family_id(user)
    return BalanceOut(family_id=family_id, balance=float(_wallet(ctx).topup(family_id, Decimal(amount))))
