import pytest

from app.core.errors import ErrorCode
from app.models import Family
from tests.conftest import bearer, make_wav

API = "/api/v1"


@pytest.fixture
def fam(auth_client, register):
    def _make(language="or", district="Puri", occupation="fisherman", phone="+919000000001", uid="uid-1"):
        body = register(phone=phone, uid=uid, family_name=f"F {uid}", district=district, language=language)
        headers = bearer(body["access_token"])
        member = auth_client.post(f"{API}/members", headers=headers,
                                  json={"name": "Ramesh", "role": "earner", "occupation": occupation}).json()
        return {"headers": headers, "family_id": body["user"]["family_id"], "member_id": member["id"]}
    return _make


def quote(client, f, text="das hazaar ka cyclone cover, kamai chaar hazaar hafte ki", audio=None):
    data = {"member_id": f["member_id"]}
    if text is not None:
        data["text"] = text
    files = {"audio": ("q.wav", audio, "audio/wav")} if audio is not None else None
    return client.post(f"{API}/policies/quote", headers=f["headers"], data=data, files=files)


def test_text_quote_odia_family(auth_client, shield, fam):
    f = fam()
    response = quote(auth_client, f)
    assert response.status_code == 201, response.text
    policy = response.json()
    assert policy["status"] == "quoted" and policy["weekly_premium"] == 151 and policy["district"] == "Puri"
    assert policy["trigger_threshold"] == {"field": "wind_gusts_10m_max", "threshold": 85.0, "unit": "km/h"}
    assert "ବାତ୍ୟା" in policy["quote_text"] and "₹151" in policy["quote_text"]
    assert shield.gnani.tts_languages == ["hi-IN"]
    assert shield.weather.calls[0][3] == 3  # forecast checked over IMMINENT_FORECAST_DAYS
    audio = auth_client.get(f"{API}/audio/{policy['audio_file']}", headers=f["headers"])
    assert audio.status_code == 200 and audio.content[:4] == b"RIFF"


def test_voice_quote_english_family(auth_client, shield, fam):
    f = fam(language="en")
    shield.gnani.transcript = "I want ten thousand rupees cyclone cover, I earn four thousand a week"
    policy = quote(auth_client, f, text=None, audio=make_wav(2)).json()
    assert policy["status"] == "quoted" and "cyclone" in policy["quote_text"]
    assert shield.gnani.tts_languages == ["en-IN"] and shield.gnani.stt_calls == 1
    assert "ten thousand" in shield.prune.calls[-1][1]


def test_discount_from_safety_score(auth_client, shield, fam, db_session):
    f = fam()
    db_session.get(Family, f["family_id"]).safety_score = 50
    db_session.commit()
    policy = quote(auth_client, f).json()
    assert policy["discount_pct"] == 10 and policy["weekly_premium"] == 136


@pytest.mark.parametrize("reply, reason", [
    ({"policy_type": "weather", "peril": "other", "coverage_amount": 10000, "weekly_income": 4000},
     "PERIL_NOT_COVERED"),
    ({"policy_type": "weather", "peril": "cyclone", "coverage_amount": 50000, "weekly_income": 4000}, "OVER_INSURED"),
    ({"policy_type": "weather", "peril": "cyclone", "coverage_amount": 8000, "weekly_income": 2000},
     "UNAFFORDABLE"),  # within 4 weeks of income, but 121 a week is over 5% of 2000
])
def test_refusals_are_saved_not_errors(auth_client, shield, fam, reply, reason):
    shield.prune.quote_reply = reply
    policy = quote(auth_client, fam()).json()
    assert policy["status"] == "refused" and policy["refusal_reason"] == reason and policy["quote_text"]
    assert policy["audio_file"]


def test_region_not_served_and_imminent_event(auth_client, shield, fam):
    other = fam(district="Sundargarh", phone="+919000000009", uid="uid-9")
    assert quote(auth_client, other).json()["refusal_reason"] == "REGION_NOT_SERVED"
    shield.weather.values = {"wind_gusts_10m_max": 95}
    assert quote(auth_client, fam()).json()["refusal_reason"] == "EVENT_IMMINENT"


def test_scam_loss_quote_skips_weather(auth_client, shield, fam):
    shield.prune.quote_reply = {"policy_type": "scam_loss", "peril": None, "coverage_amount": 8000,
                                "weekly_income": 4000}
    policy = quote(auth_client, fam()).json()
    assert policy["type"] == "scam_loss" and policy["peril"] == "scam" and policy["weekly_premium"] == 40
    assert policy["trigger_threshold"] == {} and shield.weather.calls == []


@pytest.mark.parametrize("kwargs, code", [
    ({"text": None}, ErrorCode.QUOTE_INPUT_MISSING),
    ({"text": "hello", "audio": make_wav(1)}, ErrorCode.QUOTE_INPUT_MISSING),
    ({"text": None, "audio": b"not audio"}, ErrorCode.AUDIO_UNSUPPORTED_FORMAT),
])
def test_bad_quote_input(auth_client, shield, fam, kwargs, code):
    assert quote(auth_client, fam(), **kwargs).json()["error"]["code"] == code


def test_missing_details(auth_client, shield, fam):
    shield.prune.quote_reply = {"policy_type": "weather", "peril": "cyclone", "coverage_amount": None,
                                "weekly_income": None}
    response = quote(auth_client, fam())
    assert response.status_code == 422 and response.json()["error"]["code"] == ErrorCode.QUOTE_DETAILS_MISSING


@pytest.mark.parametrize("target, code, status", [
    ("prune.error", ErrorCode.LLM_PROVIDER_ERROR, 502), ("gnani.tts_error", ErrorCode.TTS_PROVIDER_ERROR, 502),
    ("weather.error", ErrorCode.WEATHER_PROVIDER_ERROR, 502), ("weather.error", ErrorCode.PROVIDER_TIMEOUT, 504)])
def test_provider_failure_saves_nothing(auth_client, shield, fam, target, code, status):
    f = fam()
    fake, attr = target.split(".")
    setattr(getattr(shield, fake), attr, code)
    response = quote(auth_client, f)
    assert response.status_code == status and response.json()["error"]["code"] == code
    assert auth_client.get(f"{API}/policies", headers=f["headers"]).json()["total"] == 0


def test_activate_debits_wallet_once(auth_client, shield, fam):
    f = fam()
    policy_id = quote(auth_client, f).json()["id"]
    low = auth_client.post(f"{API}/policies/{policy_id}/activate", headers=f["headers"])
    assert low.status_code == 409 and low.json()["error"]["code"] == ErrorCode.INSUFFICIENT_WALLET_BALANCE
    topup = auth_client.post(f"{API}/wallet/topup", headers=f["headers"], json={"amount": 1000})
    assert topup.json()["balance"] == 1000
    active = auth_client.post(f"{API}/policies/{policy_id}/activate", headers=f["headers"]).json()
    assert active["status"] == "active" and active["expires_at"] > active["activated_at"]
    again = auth_client.post(f"{API}/policies/{policy_id}/activate", headers=f["headers"])
    assert again.json()["error"]["code"] == ErrorCode.POLICY_INVALID_STATE
    family = auth_client.get(f"{API}/families/{f['family_id']}", headers=f["headers"]).json()
    assert family["wallet_balance"] == 849
    ledger = auth_client.get(f"{API}/wallet/{f['family_id']}/transactions", headers=f["headers"]).json()
    assert [(t["type"], t["amount"]) for t in ledger["items"]] == [("premium", -151), ("topup", 1000)]
    assert quote(auth_client, f).json()["refusal_reason"] == "DUPLICATE_ACTIVE_POLICY"


def test_refused_policy_cannot_be_activated(auth_client, shield, fam):
    f = fam()
    shield.prune.quote_reply = {"policy_type": "weather", "peril": "other", "coverage_amount": 1, "weekly_income": 1}
    policy_id = quote(auth_client, f).json()["id"]
    response = auth_client.post(f"{API}/policies/{policy_id}/activate", headers=f["headers"])
    assert response.json()["error"]["code"] == ErrorCode.POLICY_INVALID_STATE


def test_topup_cap_and_validation(auth_client, shield, fam):
    f = fam()
    too_big = auth_client.post(f"{API}/wallet/topup", headers=f["headers"], json={"amount": 5001})
    assert too_big.status_code == 422 and too_big.json()["error"]["code"] == ErrorCode.WALLET_TOPUP_TOO_LARGE
    assert auth_client.post(f"{API}/wallet/topup", headers=f["headers"], json={"amount": 0}).status_code == 422


def test_list_filter_paginate_and_isolation(auth_client, shield, fam):
    f = fam()
    for _ in range(3):
        quote(auth_client, f)
    shield.prune.quote_reply = {"policy_type": "weather", "peril": "other", "coverage_amount": 1, "weekly_income": 1}
    quote(auth_client, f)
    page = auth_client.get(f"{API}/policies?page=1&page_size=2", headers=f["headers"]).json()
    assert page["total"] == 4 and len(page["items"]) == 2
    refused = auth_client.get(f"{API}/policies?status=refused", headers=f["headers"]).json()
    assert refused["total"] == 1
    other = fam(phone="+919000000002", uid="uid-2")
    policy_id = page["items"][0]["id"]
    assert auth_client.get(f"{API}/policies/{policy_id}", headers=other["headers"]).status_code == 403
    assert auth_client.post(f"{API}/policies/{policy_id}/activate", headers=other["headers"]).status_code == 403
    assert auth_client.get(f"{API}/audio/{page['items'][0]['audio_file']}", headers=other["headers"]).status_code \
        == 403
    assert auth_client.get(f"{API}/wallet/{f['family_id']}/transactions", headers=other["headers"]).status_code \
        == 403
    assert auth_client.get(f"{API}/policies/999999", headers=f["headers"]).status_code == 404
    response = auth_client.post(f"{API}/policies/quote", headers=other["headers"], data={"member_id": f["member_id"],
                                                                                         "text": "x"})
    assert response.status_code == 403
