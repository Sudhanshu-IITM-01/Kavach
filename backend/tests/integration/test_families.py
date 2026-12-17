from tests.conftest import bearer


def test_get_own_family(auth_client, register):
    body = register()
    family_id = body["user"]["family_id"]
    response = auth_client.get(f"/api/v1/families/{family_id}", headers=bearer(body["access_token"]))
    assert response.status_code == 200
    assert response.json()["id"] == family_id and response.json()["safety_score"] == 0


def test_other_family_forbidden(auth_client, register):
    mine = register()
    other = register(phone="+919000000002", uid="uid-2", family_name="Other family")
    response = auth_client.get(f"/api/v1/families/{other['user']['family_id']}",
                               headers=bearer(mine["access_token"]))
    assert response.status_code == 403 and response.json()["error"]["code"] == "AUTH_FORBIDDEN"


def test_unknown_family_not_found(auth_client, register):
    body = register()
    response = auth_client.get("/api/v1/families/999999", headers=bearer(body["access_token"]))
    assert response.status_code == 404 and response.json()["error"]["code"] == "FAMILY_NOT_FOUND"


def test_family_requires_auth(auth_client):
    assert auth_client.get("/api/v1/families/1").json()["error"]["code"] == "AUTH_TOKEN_MISSING"
