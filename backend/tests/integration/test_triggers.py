from datetime import UTC, datetime, timedelta

import pytest

from app.core.errors import ErrorCode
from app.models import Policy
from tests.conftest import bearer

API = "/api/v1"


@pytest.fixture
def insured(auth_client, register, shield):
    """A Puri family (Odia) with an active ₹10,000 cyclone policy for a fisherman (₹151 a week in April)
    and ₹1,000 topped up, so ₹849 after the premium."""
    def _make(phone="+919000000001", uid="uid-1", district="Puri"):
        body = register(phone=phone, uid=uid, family_name=f"F {uid}", district=district)
        headers = bearer(body["access_token"])
        member_id = auth_client.post(f"{API}/members", headers=headers,
                                     json={"name": "Ramesh", "role": "earner", "occupation": "fisherman"}).json()["id"]
        auth_client.post(f"{API}/wallet/topup", headers=headers, json={"amount": 1000})
        policy = auth_client.post(f"{API}/policies/quote", headers=headers,
                                  data={"member_id": member_id, "text": "cyclone cover"}).json()
        active = auth_client.post(f"{API}/policies/{policy['id']}/activate", headers=headers)
        assert active.status_code == 200, active.text
        return {"headers": headers, "family_id": body["user"]["family_id"], "policy_id": policy["id"]}
    return _make


def simulate(client, headers, **body):
    return client.post(f"{API}/triggers/simulate", headers=headers,
                       json={"district": "Puri", "peril": "cyclone"} | body)


def balance(client, f) -> float:
    return client.get(f"{API}/families/{f['family_id']}", headers=f["headers"]).json()["wallet_balance"]


def test_simulated_cyclone_pays_once(auth_client, shield, insured):
    f = insured()
    first = simulate(auth_client, f["headers"])
    assert first.status_code == 200, first.text
    result = first.json()
    assert result["met"] and result["value"] == 85 and len(result["payouts"]) == 1
    payout = result["payouts"][0]
    assert payout["amount"] == 10000 and balance(auth_client, f) == 10849
    notice = auth_client.get(f"{API}/audio/{payout['audio_file']}", headers=f["headers"])
    assert notice.status_code == 200 and shield.gnani.tts_languages[-1] == "hi-IN"
    assert auth_client.get(f"{API}/policies/{f['policy_id']}", headers=f["headers"]).json()["status"] == "paid"
    again = simulate(auth_client, f["headers"]).json()
    assert again["met"] and again["payouts"] == [] and balance(auth_client, f) == 10849
    payouts = auth_client.get(f"{API}/payouts", headers=f["headers"]).json()
    assert payouts["total"] == 1
    ledger = auth_client.get(f"{API}/wallet/{f['family_id']}/transactions?page_size=1", headers=f["headers"]).json()
    assert ledger["total"] == 3 and ledger["items"][0]["type"] == "payout"


def test_below_threshold_other_place_and_other_peril_do_not_pay(auth_client, shield, insured):
    f = insured()
    assert simulate(auth_client, f["headers"], value=40).json() | {"payouts": None} == {
        "district": "Puri", "peril": "cyclone", "source": "simulated", "value": 40.0, "threshold": 85.0,
        "unit": "km/h", "met": False, "event_id": None, "payouts": None}
    assert simulate(auth_client, f["headers"], district="Cuttack").json()["payouts"] == []
    assert simulate(auth_client, f["headers"], peril="heavy_rain").json()["payouts"] == []
    assert balance(auth_client, f) == 849


def test_expired_policy_is_not_paid(auth_client, shield, insured, db_session):
    f = insured()
    db_session.get(Policy, f["policy_id"]).expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()
    assert simulate(auth_client, f["headers"]).json()["payouts"] == []
    assert auth_client.get(f"{API}/policies/{f['policy_id']}", headers=f["headers"]).json()["status"] == "expired"


def test_each_family_paid_once_per_event(auth_client, shield, insured):
    a, b = insured(), insured(phone="+919000000002", uid="uid-2")
    result = simulate(auth_client, a["headers"]).json()
    assert len(result["payouts"]) == 2 and balance(auth_client, a) == balance(auth_client, b) == 10849
    assert auth_client.get(f"{API}/payouts", headers=a["headers"]).json()["total"] == 1  # only its own


def test_evaluate_with_real_style_readings(auth_client, shield, insured):
    f = insured()
    calm = auth_client.post(f"{API}/triggers/evaluate", headers=f["headers"]).json()["results"]
    assert [(r["district"], r["peril"], r["met"]) for r in calm] == [("Puri", "cyclone", False)]
    shield.weather.values = {"wind_gusts_10m_max": 95}
    stormy = auth_client.post(f"{API}/triggers/evaluate", headers=f["headers"]).json()["results"][0]
    assert stormy["source"] == "weatherapi" and stormy["met"] and len(stormy["payouts"]) == 1
    repeat = auth_client.post(f"{API}/triggers/evaluate", headers=f["headers"]).json()
    assert repeat["results"] == []  # the only policy is paid, so no area left to check


def test_policy_bought_after_todays_event_is_not_paid_by_it(auth_client, shield, insured):
    first = insured()
    shield.weather.values = {"wind_gusts_10m_max": 95}
    event_id = auth_client.post(f"{API}/triggers/evaluate", headers=first["headers"]).json()["results"][0]["event_id"]
    shield.weather.values = {}
    second = insured(phone="+919000000002", uid="uid-2")  # quote passes: the forecast is calm again
    shield.weather.values = {"wind_gusts_10m_max": 95}
    result = auth_client.post(f"{API}/triggers/evaluate", headers=second["headers"]).json()["results"][0]
    assert result["event_id"] == event_id and result["payouts"] == []  # same day's event, policy bought after it


def test_simulation_switch_and_unknown_area(app, auth_client, shield, insured):
    f = insured()
    assert simulate(auth_client, f["headers"], district="Delhi").json()["error"]["code"] == \
        ErrorCode.TRIGGER_UNKNOWN_AREA
    app.state.settings = app.state.settings.model_copy(update={"TRIGGER_SIMULATION_ENABLED": False})
    off = simulate(auth_client, f["headers"])
    assert off.status_code == 403 and off.json()["error"]["code"] == ErrorCode.TRIGGER_SIMULATION_DISABLED


def test_weather_failure_on_evaluate(auth_client, shield, insured):
    f = insured()
    shield.weather.error = ErrorCode.WEATHER_PROVIDER_ERROR
    response = auth_client.post(f"{API}/triggers/evaluate", headers=f["headers"])
    assert response.status_code == 502 and response.json()["error"]["code"] == ErrorCode.WEATHER_PROVIDER_ERROR


def test_payout_tts_failure_pays_nothing(auth_client, shield, insured):
    f = insured()
    shield.gnani.tts_error = ErrorCode.TTS_PROVIDER_ERROR
    assert simulate(auth_client, f["headers"]).status_code == 502
    assert balance(auth_client, f) == 849
    shield.gnani.tts_error = None
    assert len(simulate(auth_client, f["headers"]).json()["payouts"]) == 1  # retried later, paid once


def test_triggers_need_login(auth_client):
    assert auth_client.post(f"{API}/triggers/evaluate").status_code == 401
