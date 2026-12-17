"""Policy lifecycle after the quote: activate (debit the premium), read and list. Status changes are guarded."""
from datetime import UTC, datetime, timedelta

from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.core.pagination import PageParams
from app.models import Policy, User
from app.models.enums import PolicyStatus
from app.repositories.policy_repository import PolicyRepository
from app.services.member_service import MemberService
from app.services.wallet_service import WalletService

log = get_logger("policy")


class PolicyService:
    def __init__(self, members: MemberService, policies: PolicyRepository, wallet: WalletService,
                 term_days: int) -> None:
        self._members = members
        self._policies = policies
        self._wallet = wallet
        self._term = timedelta(days=term_days)

    def get_owned(self, user: User, policy_id: int) -> Policy:
        policy = self._policies.get(policy_id)
        if policy is None:
            raise AppError(ErrorCode.POLICY_NOT_FOUND)
        self._members.get_owned(user, policy.member_id)
        return policy

    def activate(self, user: User, policy_id: int) -> Policy:
        self.get_owned(user, policy_id)
        policy = self._policies.get_for_update(policy_id)
        if policy is None:
            raise AppError(ErrorCode.POLICY_NOT_FOUND)
        now = datetime.now(UTC)
        try:
            if policy.status != PolicyStatus.QUOTED:
                raise AppError(ErrorCode.POLICY_INVALID_STATE, f"cannot activate a {policy.status.value} policy")
            if self._policies.has_active(policy.member_id, policy.type, policy.peril, now):
                raise AppError(ErrorCode.POLICY_INVALID_STATE, "member already has this cover active")
            member = self._members.get_owned(user, policy.member_id)
            self._wallet.debit_premium(member.family_id, policy.weekly_premium, policy.id)
            policy.status, policy.activated_at, policy.expires_at = PolicyStatus.ACTIVE, now, now + self._term
            self._policies.commit()
        except Exception:
            self._policies.rollback()
            raise
        log.info("policy_activated", policy_id=policy.id, premium=float(policy.weekly_premium))
        return policy

    def list_for_family(self, user: User, params: PageParams, member_id: int | None,
                        status: PolicyStatus | None) -> tuple[list[Policy], int]:
        if user.family_id is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        if member_id is not None:
            self._members.get_owned(user, member_id)
        return self._policies.list_for_family(user.family_id, params, member_id, status)
