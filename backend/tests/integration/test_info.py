from tests.conftest import bearer


def test_rules_mirror_the_settings(app, auth_client, register):
    body = register()
    response = auth_client.get("/api/v1/info/rules", headers=bearer(body["access_token"]))
    assert response.status_code == 200
    s = app.state.settings
    assert response.json() == {
        "safety_score_per_scam": s.SAFETY_SCORE_PER_SCAM,
        "safety_score_max": s.SAFETY_SCORE_MAX,
        "safety_discount_pct_per_point": s.SAFETY_DISCOUNT_PCT_PER_POINT,
        "safety_discount_max_pct": s.SAFETY_DISCOUNT_MAX_PCT,
        "max_cover_weeks_of_income": s.MAX_COVER_WEEKS_OF_INCOME,
        "policy_term_days": s.POLICY_TERM_DAYS,
        "wallet_topup_max": s.WALLET_TOPUP_MAX,
        "languages": s.GNANI_STT_LANGUAGES.split(","),
    }


def test_rules_require_sign_in(auth_client):
    assert auth_client.get("/api/v1/info/rules").json()["error"]["code"] == "AUTH_TOKEN_MISSING"
