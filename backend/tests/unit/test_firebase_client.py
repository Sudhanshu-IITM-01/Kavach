import pytest
from firebase_admin import auth
from firebase_admin.exceptions import UnavailableError

from app.clients import firebase_client
from app.clients.firebase_client import FirebaseClient
from app.core.errors import AppError, ErrorCode


def _client(monkeypatch, behaviour) -> FirebaseClient:
    monkeypatch.setattr(firebase_client.auth, "verify_id_token", behaviour)
    return FirebaseClient(app=object())  # type: ignore[arg-type]


def test_verified_phone(monkeypatch):
    client = _client(monkeypatch, lambda *_a, **_k: {"uid": "u1", "phone_number": "+919000000001"})
    verified = client.verify_id_token("tok")
    assert verified.uid == "u1" and verified.phone == "+919000000001"


def test_token_without_phone(monkeypatch):
    client = _client(monkeypatch, lambda *_a, **_k: {"uid": "u1"})
    with pytest.raises(AppError) as err:
        client.verify_id_token("tok")
    assert err.value.code == ErrorCode.AUTH_PHONE_NOT_VERIFIED


@pytest.mark.parametrize("exc, code", [
    (auth.InvalidIdTokenError("bad"), ErrorCode.AUTH_PHONE_NOT_VERIFIED),
    (auth.ExpiredIdTokenError("old", cause=None), ErrorCode.AUTH_PHONE_NOT_VERIFIED),
    (ValueError("empty"), ErrorCode.AUTH_PHONE_NOT_VERIFIED),
    (auth.CertificateFetchError("down", cause=None), ErrorCode.AUTH_PROVIDER_ERROR),
    (UnavailableError("down"), ErrorCode.AUTH_PROVIDER_ERROR),
])
def test_error_mapping(monkeypatch, exc, code):
    def _raise(*_a, **_k):
        raise exc
    with pytest.raises(AppError) as err:
        _client(monkeypatch, _raise).verify_id_token("tok")
    assert err.value.code == code
