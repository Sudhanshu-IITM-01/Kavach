from datetime import UTC, datetime, timedelta
from pathlib import Path

from app.models import CallAnalysis
from scripts.purge_audio import purge
from tests.conftest import bearer, make_wav

API = "/api/v1"


def test_members_create_list_paginate_and_isolation(auth_client, register):
    body = register()
    headers, family_id = bearer(body["access_token"]), body["user"]["family_id"]
    for name in ("A", "B", "C"):
        assert auth_client.post(f"{API}/members", headers=headers, json={"name": name, "role": "earner",
                                                                           "phone": "+919000000123"}).status_code == 201
    page = auth_client.get(f"{API}/families/{family_id}/members?page=2&page_size=2", headers=headers).json()
    assert page["total"] == 3 and [m["name"] for m in page["items"]] == ["C"]
    bad = auth_client.post(f"{API}/members", headers=headers, json={"name": "D", "role": "boss"})
    assert bad.status_code == 422
    other = bearer(register(phone="+919000000002", uid="uid-2", family_name="Other")["access_token"])
    assert auth_client.get(f"{API}/families/{family_id}/members", headers=other).status_code == 403


def test_purge_deletes_old_recordings_keeps_record(app, auth_client, register, shield, db_session):
    body = register()
    headers = bearer(body["access_token"])
    member_id = auth_client.post(f"{API}/members", headers=headers, json={"name": "S", "role": "elder"}).json()["id"]
    call = auth_client.post(f"{API}/calls/analyze", headers=headers, data={"member_id": member_id},
                            files={"audio": ("c.wav", make_wav(1), "audio/wav")}).json()
    settings = app.state.settings
    recording = Path(settings.AUDIO_STORAGE_DIR) / call["audio_file"]
    assert recording.exists()
    assert purge(db_session, settings, datetime.now(UTC)) == 0  # not old enough
    assert purge(db_session, settings, datetime.now(UTC) + timedelta(days=settings.AUDIO_RETENTION_DAYS + 1)) == 1
    assert not recording.exists()
    assert db_session.get(CallAnalysis, call["id"]).audio_path is None
    assert auth_client.get(f"{API}/audio/{call['audio_file']}", headers=headers).status_code == 404
    kept = auth_client.get(f"{API}/calls/{call['id']}", headers=headers).json()
    assert kept["audio_file"] is None and kept["transcript"]
    assert auth_client.get(f"{API}/audio/{kept['warning_audio_file']}", headers=headers).status_code == 200
