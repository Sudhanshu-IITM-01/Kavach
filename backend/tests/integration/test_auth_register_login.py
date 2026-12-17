from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import Family, User
from tests.conftest import bearer, register_body

REGISTER = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"


def _code(response) -> str:
    return response.json()["error"]["code"]


def test_register_creates_verified_user_family_and_cookie(auth_client, settings, db_session):
    response = auth_client.post(REGISTER, json=register_body())
    assert response.status_code == 201
    body = response.json()
    assert body["access_token"] and body["user"]["phone"] == "+919000000001"
    assert body["user"]["phone_verified"] is True
    cookie = response.headers["set-cookie"]
    assert settings.REFRESH_COOKIE_NAME in cookie and "HttpOnly" in cookie and "Path=/api/v1/auth" in cookie
    user = db_session.scalar(select(User).where(User.phone == "+919000000001"))
    assert user.pin_hash != "1234" and user.firebase_uid == "uid-1"
    assert db_session.get(Family, user.family_id).district == "Puri"


def test_register_phone_taken(auth_client, register):
    register()
    response = auth_client.post(REGISTER, json=register_body(uid="uid-other"))
    assert response.status_code == 409 and _code(response) == "AUTH_PHONE_TAKEN"


@pytest.mark.parametrize("token, status, code", [("bad", 401, "AUTH_PHONE_NOT_VERIFIED"),
                                                 ("down", 502, "AUTH_PROVIDER_ERROR")])
def test_register_firebase_failures(auth_client, token, status, code):
    response = auth_client.post(REGISTER, json={**register_body(), "firebase_id_token": token})
    assert response.status_code == status and _code(response) == code


@pytest.mark.parametrize("pin", ["12", "1234567", "12a4", "١٢٣٤"])
def test_register_bad_pin_format(auth_client, pin):
    response = auth_client.post(REGISTER, json=register_body(pin=pin))
    assert response.status_code == 422 and _code(response) == "VALIDATION_ERROR"


def test_register_bad_language(auth_client):
    body = register_body()
    body["family"]["preferred_language"] = "fr"
    assert _code(auth_client.post(REGISTER, json=body)) == "VALIDATION_ERROR"


def test_login_success_returns_token_and_cookie(auth_client, register, settings):
    register()
    response = auth_client.post(LOGIN, json={"phone": "+919000000001", "pin": "1234"})
    assert response.status_code == 200
    assert settings.REFRESH_COOKIE_NAME in response.headers["set-cookie"]
    me = auth_client.get("/api/v1/auth/me", headers=bearer(response.json()["access_token"]))
    assert me.status_code == 200 and me.json()["family"]["name"] == "Behera family"


@pytest.mark.parametrize("phone, pin", [("+919000000001", "9999"), ("+919000000002", "1234")])
def test_login_wrong_pin_or_unknown_phone(auth_client, register, phone, pin):
    register()
    response = auth_client.post(LOGIN, json={"phone": phone, "pin": pin})
    assert response.status_code == 401 and _code(response) == "AUTH_INVALID_CREDENTIALS"


def test_login_bad_phone_format(auth_client):
    assert _code(auth_client.post(LOGIN, json={"phone": "9000000001", "pin": "1234"})) == "VALIDATION_ERROR"


def test_lockout_after_max_attempts(auth_client, register, settings, db_session):
    register()
    wrong = {"phone": "+919000000001", "pin": "9999"}
    codes = [_code(auth_client.post(LOGIN, json=wrong)) for _ in range(settings.PIN_MAX_ATTEMPTS)]
    assert codes[:-1] == ["AUTH_INVALID_CREDENTIALS"] * (settings.PIN_MAX_ATTEMPTS - 1)
    assert codes[-1] == "AUTH_ACCOUNT_LOCKED"
    locked = auth_client.post(LOGIN, json={"phone": "+919000000001", "pin": "1234"})
    assert locked.status_code == 423

    user = db_session.scalar(select(User).where(User.phone == "+919000000001"))
    user.locked_until = datetime.now(UTC) - timedelta(seconds=1)
    db_session.commit()
    assert auth_client.post(LOGIN, json={"phone": "+919000000001", "pin": "1234"}).status_code == 200


def test_success_resets_failed_attempts(auth_client, register, db_session):
    register()
    auth_client.post(LOGIN, json={"phone": "+919000000001", "pin": "9999"})
    auth_client.post(LOGIN, json={"phone": "+919000000001", "pin": "1234"})
    user = db_session.scalar(select(User).where(User.phone == "+919000000001"))
    db_session.refresh(user)
    assert user.failed_pin_attempts == 0
