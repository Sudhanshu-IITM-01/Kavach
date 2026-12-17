from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.services.token_service import TokenService
from tests.conftest import bearer

REFRESH = "/api/v1/auth/refresh"
LOGOUT = "/api/v1/auth/logout"
ME = "/api/v1/auth/me"


def _code(response) -> str:
    return response.json()["error"]["code"]


def _send_refresh(client, settings, raw: str):
    """Send exactly one refresh cookie; the jar is cleared so stored cookies don't conflict."""
    client.cookies.clear()
    response = client.post(REFRESH, headers={"Cookie": f"{settings.REFRESH_COOKIE_NAME}={raw}"})
    client.cookies.clear()
    return response


def _issued(response, settings) -> str:
    return response.cookies.get(settings.REFRESH_COOKIE_NAME)


def test_refresh_rotates_token(auth_client, register, settings):
    register()
    first = auth_client.cookies.get(settings.REFRESH_COOKIE_NAME)
    response = _send_refresh(auth_client, settings, first)
    assert response.status_code == 200 and response.json()["access_token"]
    second = _issued(response, settings)
    assert second and second != first
    assert auth_client.get(ME, headers=bearer(response.json()["access_token"])).status_code == 200


def test_reused_refresh_token_revokes_all(auth_client, register, settings):
    register()
    first = auth_client.cookies.get(settings.REFRESH_COOKIE_NAME)
    second = _issued(_send_refresh(auth_client, settings, first), settings)
    reused = _send_refresh(auth_client, settings, first)
    assert reused.status_code == 401 and _code(reused) == "AUTH_TOKEN_INVALID"
    assert _code(_send_refresh(auth_client, settings, second)) == "AUTH_TOKEN_INVALID"


def test_refresh_without_cookie(auth_client):
    auth_client.cookies.clear()
    response = auth_client.post(REFRESH)
    assert response.status_code == 401 and _code(response) == "AUTH_TOKEN_MISSING"


def test_refresh_unknown_token(auth_client, settings):
    assert _code(_send_refresh(auth_client, settings, "not-a-real-token")) == "AUTH_TOKEN_INVALID"


def test_logout_revokes_and_clears_cookie(auth_client, register, settings):
    register()
    raw = auth_client.cookies.get(settings.REFRESH_COOKIE_NAME)
    response = auth_client.post(LOGOUT)
    assert response.status_code == 204
    assert 'Max-Age=0' in response.headers["set-cookie"] or "expires" in response.headers["set-cookie"].lower()
    assert _code(_send_refresh(auth_client, settings, raw)) == "AUTH_TOKEN_INVALID"


def test_logout_without_cookie_is_ok(auth_client):
    auth_client.cookies.clear()
    assert auth_client.post(LOGOUT).status_code == 204


def test_me_missing_token(auth_client):
    response = auth_client.get(ME)
    assert response.status_code == 401 and _code(response) == "AUTH_TOKEN_MISSING"


@pytest.mark.parametrize("header", ["Bearer garbage", "Basic abc", "Bearer "])
def test_me_invalid_token(auth_client, header):
    response = auth_client.get(ME, headers={"Authorization": header})
    assert response.status_code == 401 and _code(response) == "AUTH_TOKEN_INVALID"


def test_me_expired_token(auth_client, register, settings, db_session):
    user_id = register()["user"]["id"]
    past = datetime.now(UTC) - timedelta(minutes=settings.JWT_ACCESS_TTL_MINUTES + 1)
    token = TokenService(settings, RefreshTokenRepository(db_session), clock=lambda: past).issue_access(user_id)
    response = auth_client.get(ME, headers=bearer(token))
    assert response.status_code == 401 and _code(response) == "AUTH_TOKEN_EXPIRED"


def test_me_token_signed_with_other_secret(auth_client, register, settings):
    user_id = register()["user"]["id"]
    token = jwt.encode({"sub": str(user_id), "type": "access", "iat": datetime.now(UTC),
                        "exp": datetime.now(UTC) + timedelta(minutes=5)}, "y" * 40, algorithm="HS256")
    assert _code(auth_client.get(ME, headers=bearer(token))) == "AUTH_TOKEN_INVALID"


def test_me_token_for_missing_user(auth_client, settings, db_session):
    token = TokenService(settings, RefreshTokenRepository(db_session)).issue_access(999_999)
    assert _code(auth_client.get(ME, headers=bearer(token))) == "AUTH_TOKEN_INVALID"
