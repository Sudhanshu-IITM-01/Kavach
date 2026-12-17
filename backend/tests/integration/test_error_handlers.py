import pytest
from fastapi import Query

from app.core.errors import CATALOGUE, AppError, ErrorCode


@pytest.fixture
def probe_client(app, client):
    @app.get("/_test/app-error/{code}")
    def _raise(code: str):
        raise AppError(ErrorCode(code))

    @app.get("/_test/boom")
    def _boom():
        raise RuntimeError("secret detail must not leak")

    @app.get("/_test/validate")
    def _validate(n: int = Query()):
        return {"n": n}

    return client


@pytest.mark.parametrize("code", list(ErrorCode))
def test_each_code_maps_to_status_and_body(probe_client, code):
    response = probe_client.get(f"/_test/app-error/{code.value}", headers={"X-Request-ID": "rid"})
    assert response.status_code == CATALOGUE[code].status
    assert response.json() == {"error": {"code": code.value, "message": CATALOGUE[code].message,
                                         "request_id": "rid"}}


def test_unknown_exception_returns_general_code(probe_client):
    response = probe_client.get("/_test/boom")
    assert response.status_code == 500
    body = response.json()["error"]
    assert body["code"] == "RAKSHA_INTERNAL_ERROR" and body["request_id"]
    assert "secret" not in response.text


def test_validation_error(probe_client):
    response = probe_client.get("/_test/validate?n=abc")
    assert response.status_code == 422 and response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_unknown_route(probe_client):
    response = probe_client.get("/api/v1/nope")
    assert response.status_code == 404 and response.json()["error"]["code"] == "ROUTE_NOT_FOUND"


def test_wrong_method(probe_client):
    response = probe_client.post("/api/v1/health")
    assert response.status_code == 405 and response.json()["error"]["code"] == "METHOD_NOT_ALLOWED"
