from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest

from app.clients.firebase_client import VerifiedPhone
from app.core.errors import AppError, ErrorCode
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.services.ownership_service import OwnershipService
from app.services.phone_verification_service import PhoneVerificationService
from app.services.token_service import TokenService, hash_token


class _Firebase:
    def __init__(self, phone: str) -> None:
        self.phone = phone

    def verify_id_token(self, _token: str) -> VerifiedPhone:
        return VerifiedPhone(uid="u", phone=self.phone)


def test_phone_verification_accepts_e164():
    assert PhoneVerificationService(_Firebase("+919000000001")).verify("t").phone == "+919000000001"


def test_phone_verification_rejects_non_e164():
    with pytest.raises(AppError) as err:
        PhoneVerificationService(_Firebase("9000000001")).verify("t")
    assert err.value.code == ErrorCode.AUTH_PHONE_NOT_VERIFIED


def test_ownership_allows_own_family():
    OwnershipService().ensure_family_access(SimpleNamespace(id=1, family_id=7), 7)


@pytest.mark.parametrize("family_id", [None, 8])
def test_ownership_forbids_other_or_no_family(family_id):
    with pytest.raises(AppError) as err:
        OwnershipService().ensure_family_access(SimpleNamespace(id=1, family_id=family_id), 7)
    assert err.value.code == ErrorCode.AUTH_FORBIDDEN


def test_access_token_round_trip(settings, db_session):
    tokens = TokenService(settings, RefreshTokenRepository(db_session))
    assert tokens.decode_access(tokens.issue_access(42)) == 42


def test_refresh_token_stored_only_as_hash(settings, db_session, register):
    user_id = register()["user"]["id"]
    repo = RefreshTokenRepository(db_session)
    raw = TokenService(settings, repo).issue_refresh(user_id)
    stored = repo.get_by_hash(hash_token(raw))
    assert stored is not None and stored.token_hash != raw


def test_expired_refresh_token(settings, db_session, register):
    user_id = register()["user"]["id"]
    repo = RefreshTokenRepository(db_session)
    past = datetime.now(UTC) - timedelta(days=settings.JWT_REFRESH_TTL_DAYS + 1)
    raw = TokenService(settings, repo, clock=lambda: past).issue_refresh(user_id)
    with pytest.raises(AppError) as err:
        TokenService(settings, repo).rotate(raw)
    assert err.value.code == ErrorCode.AUTH_TOKEN_EXPIRED
