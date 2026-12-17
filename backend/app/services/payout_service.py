"""Pays every active Weather Cover policy matched by a trigger event: the full coverage, once, with a spoken notice.
Each policy is locked, re-checked and committed on its own, so a re-run (or a second event) never pays twice."""
from dataclasses import dataclass
from datetime import datetime

from app.core.logging import get_logger
from app.models import Payout, TriggerEvent
from app.models.enums import PolicyStatus
from app.repositories.family_repository import FamilyRepository
from app.repositories.member_repository import MemberRepository
from app.repositories.payout_repository import PayoutRepository
from app.repositories.policy_repository import PolicyRepository
from app.services import quote_text
from app.services.audio_storage_service import AudioStorageService
from app.services.voice_service import VoiceService
from app.services.wallet_service import WalletService

log = get_logger("payout")


@dataclass
class PayoutService:
    policies: PolicyRepository
    payouts: PayoutRepository
    members: MemberRepository
    families: FamilyRepository
    wallet: WalletService
    voice: VoiceService
    storage: AudioStorageService

    def pay_event(self, event: TriggerEvent) -> list[Payout]:
        paid: list[Payout] = []
        for policy_id in self.policies.active_weather_ids(event.district, event.peril):
            payout = self._pay_one(policy_id, event, event.occurred_at)
            if payout is not None:
                paid.append(payout)
        return paid

    def _pay_one(self, policy_id: int, event: TriggerEvent, when: datetime) -> Payout | None:
        policy = self.policies.get_for_update(policy_id)
        if policy is None or policy.status != PolicyStatus.ACTIVE:
            self.policies.rollback()
            return None
        if policy.activated_at is None or policy.activated_at > when:
            self.policies.rollback()  # bought after the event: this event is not covered
            return None
        if policy.expires_at is not None and policy.expires_at <= when:
            policy.status = PolicyStatus.EXPIRED
            self.policies.commit()
            return None
        member = self.members.get(policy.member_id)
        family = self.families.get(member.family_id) if member else None
        if member is None or family is None:
            self.policies.rollback()
            return None
        amount = int(policy.coverage_amount)
        message = quote_text.payout(family.preferred_language, policy.peril, policy.district, amount)
        notice: str | None = None
        try:
            notice = self.storage.save(self.voice.speak(message.spoken, family.preferred_language), "wav").filename
            payout = self.payouts.add(Payout(policy_id=policy.id, trigger_event_id=event.id,
                                             amount=policy.coverage_amount, tts_audio_path=notice))
            self.wallet.credit_payout(family.id, policy.coverage_amount, payout.id)
            policy.status = PolicyStatus.PAID
            self.policies.commit()
        except Exception:
            self.policies.rollback()
            self.storage.delete(notice)
            raise
        log.info("payout_made", policy_id=policy.id, payout_id=payout.id, event_id=event.id, amount=amount)
        return payout
