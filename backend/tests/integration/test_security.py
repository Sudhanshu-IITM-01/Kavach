"""Security headers, rate limits, input limits and log hygiene."""
from fastapi.testclient import TestClient

from app.core.logging import configure_logging
from app.main import create_app
from app.middleware.security_headers import HEADERS
from tests.conftest import bearer


def limit(app, **values) -> None:
    app.state.settings = app.state.settings.model_copy(update=values)


def test_security_headers_on_success_and_error(client):
    for response in (client.get("/api/v1/health"), client.get("/api/v1/nope"), client.get("/api/v1/auth/me")):
        for name, value in HEADERS.items():
            assert response.headers[name] == value
        assert "Strict-Transport-Security" not in response.headers


def test_hsts_only_when_enabled(settings, tmp_path):
    app = create_app(settings.model_copy(update={"HSTS_ENABLED": True, "AUDIO_STORAGE_DIR": str(tmp_path)}))
    try:
        with TestClient(app) as c:
            assert c.get("/api/v1/nope").headers["Strict-Transport-Security"].startswith("max-age=")
    finally:
        app.state.engine.dispose()


def test_login_limited_per_ip_with_retry_after(app, auth_client):
    limit(app, RATE_LIMIT_AUTH_PER_WINDOW=2)
    body = {"phone": "+919000000099", "pin": "1234"}
    assert [auth_client.post("/api/v1/auth/login", json=body).status_code for _ in range(2)] == [401, 401]
    blocked = auth_client.post("/api/v1/auth/login", json=body)
    assert blocked.status_code == 429 and blocked.json()["error"]["code"] == "RATE_LIMITED"
    assert int(blocked.headers["Retry-After"]) >= 1
    # Each auth route has its own count, and unlimited routes are unaffected.
    assert auth_client.post("/api/v1/auth/refresh").status_code != 429
    assert auth_client.get("/api/v1/health").status_code == 200


def test_credit_spending_routes_limited_per_user(app, auth_client, register):
    limit(app, RATE_LIMIT_EXPENSIVE_PER_WINDOW=1)
    first = bearer(register()["access_token"])
    second = bearer(register(phone="+919000000002", uid="uid-2")["access_token"])
    form = {"member_id": "999999", "text": "cyclone cover 10000, 4000 a week"}
    assert auth_client.post("/api/v1/policies/quote", data=form, headers=first).status_code == 404
    assert auth_client.post("/api/v1/policies/quote", data=form, headers=first).status_code == 429
    assert auth_client.post("/api/v1/policies/quote", data=form, headers=second).status_code == 404
    assert auth_client.post("/api/v1/calls/999999/report", headers=first).status_code == 404  # its own count


def test_quote_text_over_the_limit_rejected(app, auth_client, register):
    limit(app, QUOTE_TEXT_MAX_CHARS=20)
    token = bearer(register()["access_token"])
    response = auth_client.post("/api/v1/policies/quote", data={"member_id": "1", "text": "x" * 21}, headers=token)
    assert response.status_code == 422 and response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_validation_errors_never_log_the_submitted_value(auth_client, settings, capfd):
    secret = "PINLEAK" * 6  # longer than any PIN, so validation rejects it
    configure_logging("INFO")  # validation errors are logged at info; tests normally run at WARNING
    try:
        assert auth_client.post("/api/v1/auth/login", json={"phone": "+919000000099", "pin": secret}).status_code == 422
    finally:
        configure_logging(settings.LOG_LEVEL)
    out = capfd.readouterr().out
    assert "validation_error" in out and "PINLEAK" not in out
