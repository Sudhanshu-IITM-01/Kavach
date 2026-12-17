from pathlib import Path

import pytest

from app.core.errors import ErrorCode
from tests.conftest import bearer, make_wav

API = "/api/v1"


@pytest.fixture
def family(auth_client, register):
    """A registered user (Odia-preferring family) with one elder member."""
    body = register()
    headers = bearer(body["access_token"])
    member = auth_client.post(f"{API}/members", headers=headers, json={"name": "Sabitri", "role": "elder"})
    assert member.status_code == 201, member.text
    return {"headers": headers, "family_id": body["user"]["family_id"], "member_id": member.json()["id"]}


def analyze(client, family, audio: bytes | None = None, filename: str = "call.wav"):
    files = {"audio": (filename, audio if audio is not None else make_wav(3), "audio/wav")}
    return client.post(f"{API}/calls/analyze", headers=family["headers"], data={"member_id": family["member_id"]},
                       files=files if audio != b"" else None)


def test_analyze_scam_call_end_to_end(auth_client, shield, family):
    response = analyze(auth_client, family)
    assert response.status_code == 201, response.text
    call = response.json()
    assert call["verdict"] == "scam" and call["scam_type"] == "digital_arrest"
    assert call["red_flags"] == [{"quote": "Aap digital arrest mein hain",
                                  "reason": "Police never arrest anyone by phone."}]
    assert call["explanation"] and call["language"] == "hi-IN"
    assert shield.gnani.tts_languages == ["hi-IN"]  # Odia family: Odia text, Hindi voice
    explain = dict(shield.prune.calls)["explain"]
    assert '"family_language": "the Odia language (ଓଡ଼ିଆ) in Odia script' in explain and '"verdict": "scam"' in explain
    assert [op for op, _ in shield.prune.calls] == ["check", "explain"]
    for key in ("audio_file", "warning_audio_file"):
        audio = auth_client.get(f"{API}/audio/{call[key]}", headers=family["headers"])
        assert audio.status_code == 200 and audio.content[:4] == b"RIFF"
    fam = auth_client.get(f"{API}/families/{family['family_id']}", headers=family["headers"]).json()
    assert fam["safety_score"] == 5


def test_safe_call_has_no_red_flags_and_no_score(auth_client, shield, family):
    shield.risk.p_scam = 0.05
    call = analyze(auth_client, family).json()
    assert call["verdict"] == "safe" and call["red_flags"] == [] and call["scam_type"] is None
    fam = auth_client.get(f"{API}/families/{family['family_id']}", headers=family["headers"]).json()
    assert fam["safety_score"] == 0


def test_suspicious_band(auth_client, shield, family):
    shield.risk.p_scam = 0.45
    shield.prune.check_reply = {"demands": [{"quote": "Aap digital arrest mein hain", "kind": "secrecy"}]}
    assert analyze(auth_client, family).json()["verdict"] == "suspicious"


@pytest.mark.parametrize("p_scam, demands, verdict", [
    (0.95, [], "suspicious"),                                           # no demand: scam drops to suspicious
    (0.45, [], "safe"),                                                 # no demand: suspicious drops to safe
    (0.95, [{"quote": "something never said", "kind": "money"}], "suspicious"),   # ungrounded quote ignored
    (0.95, [{"quote": "Abhi 50,000 rupaye transfer karo", "kind": "weather"}], "suspicious"),  # unknown kind
    (0.45, [{"quote": "Aap digital arrest mein hain", "kind": "secrecy"}], "suspicious"),
])
def test_demand_check_adjusts_verdict(auth_client, shield, family, p_scam, demands, verdict):
    shield.risk.p_scam = p_scam
    shield.prune.check_reply = {"demands": demands}
    call = analyze(auth_client, family).json()
    assert call["verdict"] == verdict
    assert (call["scam_type"] is None) == (verdict == "safe")
    fam = auth_client.get(f"{API}/families/{family['family_id']}", headers=family["headers"]).json()
    assert fam["safety_score"] == 0  # only a confirmed SCAM raises the score


def test_suspicious_call_with_money_demand_is_a_scam(auth_client, shield, family):
    shield.risk.p_scam = 0.45  # SUSPICIOUS from the model; the default fake check finds a grounded money demand
    call = analyze(auth_client, family).json()
    assert call["verdict"] == "scam" and call["scam_type"] == "digital_arrest"
    fam = auth_client.get(f"{API}/families/{family['family_id']}", headers=family["headers"]).json()
    assert fam["safety_score"] == 5


def test_safe_model_verdict_skips_the_check(auth_client, shield, family):
    shield.risk.p_scam = 0.05
    analyze(auth_client, family)
    assert [op for op, _ in shield.prune.calls] == ["explain"]


def test_long_call_is_transcribed_in_chunks(auth_client, shield, family):
    response = analyze(auth_client, family, make_wav(61))
    assert response.status_code == 201 and shield.gnani.stt_calls == 3  # 28 s chunks: 28 + 28 + 5


@pytest.mark.parametrize("audio, filename, code", [
    (b"", "call.wav", ErrorCode.AUDIO_MISSING),
    (b"not audio at all, just text", "call.wav", ErrorCode.AUDIO_UNSUPPORTED_FORMAT),
    (b"RIFF\\x00\\x00\\x00\\x00WAVEgarbage-that-will-not-decode", "call.wav", ErrorCode.AUDIO_UNSUPPORTED_FORMAT),
])
def test_bad_uploads(auth_client, shield, family, audio, filename, code):
    response = analyze(auth_client, family, audio, filename)
    assert response.json()["error"]["code"] == code


def test_too_large_and_too_long(app, auth_client, shield, family):
    settings = app.state.settings
    app.state.settings = settings.model_copy(update={"AUDIO_MAX_BYTES": 1000})
    assert analyze(auth_client, family).json()["error"]["code"] == ErrorCode.AUDIO_TOO_LARGE
    app.state.settings = settings.model_copy(update={"AUDIO_MAX_SECONDS": 30, "STT_CHUNK_SECONDS": 28})
    assert analyze(auth_client, family, make_wav(31)).json()["error"]["code"] == ErrorCode.AUDIO_TOO_LONG


def test_no_speech(auth_client, shield, family):
    shield.gnani.transcript = ""
    assert analyze(auth_client, family).json()["error"]["code"] == ErrorCode.AUDIO_NO_SPEECH


@pytest.mark.parametrize("target, code, status", [
    ("gnani.stt_error", ErrorCode.STT_PROVIDER_ERROR, 502),
    ("gnani.tts_error", ErrorCode.TTS_PROVIDER_ERROR, 502),
    ("prune.error", ErrorCode.LLM_PROVIDER_ERROR, 502),
    ("risk.error", ErrorCode.RISK_MODEL_ERROR, 502),
    ("gnani.stt_error", ErrorCode.PROVIDER_TIMEOUT, 504),
])
def test_provider_failures_save_nothing(app, auth_client, shield, family, target, code, status):
    fake, attr = target.split(".")
    setattr(getattr(shield, fake), attr, code)
    response = analyze(auth_client, family)
    assert response.status_code == status and response.json()["error"]["code"] == code
    listing = auth_client.get(f"{API}/calls", headers=family["headers"]).json()
    assert listing["total"] == 0
    storage = app.state.settings.AUDIO_STORAGE_DIR
    assert not Path(storage).exists() or not any(Path(storage).iterdir())


def test_ungrounded_quotes_are_dropped(auth_client, shield, family):
    shield.prune.explain_reply = {"red_flags": [{"quote": "send me your OTP", "reason": "x"}],
                                  "explanation": "e", "spoken_warning": "w"}
    assert analyze(auth_client, family).json()["red_flags"] == []


def test_list_get_and_pagination(auth_client, shield, family):
    ids = [analyze(auth_client, family).json()["id"] for _ in range(3)]
    page = auth_client.get(f"{API}/calls?page=1&page_size=2", headers=family["headers"]).json()
    assert page["total"] == 3 and page["total_pages"] == 2 and [c["id"] for c in page["items"]] == ids[::-1][:2]
    one = auth_client.get(f"{API}/calls/{ids[0]}", headers=family["headers"])
    assert one.status_code == 200 and one.json()["transcript"]
    filtered = auth_client.get(f"{API}/calls?member_id={family['member_id']}", headers=family["headers"]).json()
    assert filtered["total"] == 3


def test_list_filters_by_verdict(auth_client, shield, family):
    verdicts = [analyze(auth_client, family).json()["verdict"] for _ in range(2)]
    for verdict in ("scam", "suspicious", "safe"):
        page = auth_client.get(f"{API}/calls?verdict={verdict}", headers=family["headers"]).json()
        assert page["total"] == verdicts.count(verdict)
        assert all(c["verdict"] == verdict for c in page["items"])
    assert auth_client.get(f"{API}/calls?verdict=maybe", headers=family["headers"]).status_code == 422


def test_report_is_drafted_once(auth_client, shield, family):
    call_id = analyze(auth_client, family).json()["id"]
    first = auth_client.post(f"{API}/calls/{call_id}/report", headers=family["headers"])
    second = auth_client.post(f"{API}/calls/{call_id}/report", headers=family["headers"])
    assert first.status_code == 200 and first.json()["status"] == "draft"
    assert second.json()["id"] == first.json()["id"]
    assert [op for op, _ in shield.prune.calls].count("complaint") == 1


def test_other_family_cannot_see_call_audio_or_member(auth_client, register, shield, family):
    call = analyze(auth_client, family).json()
    other = bearer(register(phone="+919000000002", uid="uid-2", family_name="Other")["access_token"])
    assert auth_client.get(f"{API}/calls/{call['id']}", headers=other).status_code == 403
    assert auth_client.get(f"{API}/audio/{call['audio_file']}", headers=other).status_code == 403
    assert auth_client.post(f"{API}/calls/{call['id']}/report", headers=other).status_code == 403
    response = auth_client.post(f"{API}/calls/analyze", headers=other, data={"member_id": family["member_id"]},
                                files={"audio": ("c.wav", make_wav(1), "audio/wav")})
    assert response.status_code == 403
    assert auth_client.get(f"{API}/calls?member_id={family['member_id']}", headers=other).status_code == 403


@pytest.mark.parametrize("path", ["/calls/999999", "/audio/" + "0" * 32 + ".wav", "/audio/..%2F..%2Fetc%2Fpasswd"])
def test_not_found(auth_client, shield, family, path):
    response = auth_client.get(f"{API}{path}", headers=family["headers"])
    assert response.status_code == 404


def test_unknown_member(auth_client, shield, family):
    response = auth_client.post(f"{API}/calls/analyze", headers=family["headers"], data={"member_id": 999999},
                                files={"audio": ("c.wav", make_wav(1), "audio/wav")})
    assert response.json()["error"]["code"] == ErrorCode.MEMBER_NOT_FOUND
