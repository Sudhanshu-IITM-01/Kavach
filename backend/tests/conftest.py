import io
import math
import struct
import wave
from collections.abc import Iterator
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.clients.firebase_client import VerifiedPhone, get_firebase_client
from app.clients.gnani_client import SttResult, get_gnani_client
from app.clients.prune_client import get_prune_client
from app.clients.risk_model_client import get_risk_model_client
from app.clients.weather_client import DailyReading, get_weather_client
from app.core.config import Settings, load_settings
from app.core.database import get_db
from app.core.errors import AppError, ErrorCode
from app.main import create_app
from app.schemas.risk import ModelScore
from app.services.risk_labels import SCAM_LABELS


@pytest.fixture(scope="session")
def settings() -> Settings:
    return load_settings(".env.test")


@pytest.fixture
def db_session(app) -> Iterator[Session]:
    """A session inside a transaction that is rolled back after each test."""
    connection = app.state.engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def app(settings, tmp_path):
    """Each test gets its own app and engine; the engine is disposed after it so pooled connections never pile up."""
    application = create_app(settings.model_copy(update={"AUDIO_STORAGE_DIR": str(tmp_path / "audio")}))
    yield application
    application.state.engine.dispose()


@pytest.fixture
def client(app, db_session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


class FakeFirebaseClient:
    """Stands in for Firebase. Tokens look like 'ok:<phone>:<uid>', 'bad' (rejected) or 'down' (provider error)."""

    def verify_id_token(self, id_token: str) -> VerifiedPhone:
        if id_token == "bad":
            raise AppError(ErrorCode.AUTH_PHONE_NOT_VERIFIED)
        if id_token == "down":
            raise AppError(ErrorCode.AUTH_PROVIDER_ERROR)
        _, phone, uid = id_token.split(":")
        return VerifiedPhone(uid=uid, phone=phone)


@pytest.fixture
def auth_client(app, client) -> TestClient:
    app.dependency_overrides[get_firebase_client] = FakeFirebaseClient
    return client


def register_body(phone: str = "+919000000001", uid: str = "uid-1", pin: str = "1234",
                  family_name: str = "Behera family", district: str = "Puri", language: str = "or") -> dict:
    return {"firebase_id_token": f"ok:{phone}:{uid}", "name": "Sabitri", "pin": pin,
            "family": {"name": family_name, "district": district, "preferred_language": language}}


@pytest.fixture
def register(auth_client):
    def _register(**kwargs) -> dict:
        response = auth_client.post("/api/v1/auth/register", json=register_body(**kwargs))
        assert response.status_code == 201, response.text
        return response.json()
    return _register


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def make_wav(seconds: float, rate: int = 16000) -> bytes:
    """A mono 16-bit WAV with a quiet 440 Hz tone."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as writer:
        writer.setnchannels(1)
        writer.setsampwidth(2)
        writer.setframerate(rate)
        frames = int(seconds * rate)
        writer.writeframes(b"".join(struct.pack("<h", int(3000 * math.sin(2 * math.pi * 440 * i / rate)))
                                    for i in range(frames)))
    return buffer.getvalue()


SCAM_TRANSCRIPT = ("Main CBI officer bol raha hoon. Aap digital arrest mein hain. "
                   "Abhi 50,000 rupaye transfer karo varna jail.")


class FakeGnani:
    def __init__(self) -> None:
        self.transcript = SCAM_TRANSCRIPT
        self.stt_error: ErrorCode | None = None
        self.tts_error: ErrorCode | None = None
        self.stt_calls = 0
        self.tts_languages: list[str] = []

    def transcribe_wav(self, wav: bytes) -> SttResult:
        self.stt_calls += 1
        if self.stt_error:
            raise AppError(self.stt_error)
        return SttResult(text=self.transcript, language="hi-IN")

    def synthesize(self, text: str, language: str) -> bytes:
        if self.tts_error:
            raise AppError(self.tts_error)
        self.tts_languages.append(language)
        return make_wav(0.2)


class FakePrune:
    def __init__(self) -> None:
        self.error: ErrorCode | None = None
        self.calls: list[tuple[str, str]] = []
        self.explain_reply = {
            "red_flags": [{"quote": "Aap digital arrest mein hain", "reason": "Police never arrest anyone by phone."},
                          {"quote": "invented quote not in the call", "reason": "made up"}],
            "explanation": "Yeh ek digital arrest fraud call hai.", "spoken_warning": "Saavdhan, yeh fraud hai."}
        self.complaint_reply = {"complaint": "I received a fraud call claiming to be from the CBI."}
        self.check_reply = {"demands": [{"quote": "Abhi 50,000 rupaye transfer karo", "kind": "money"}]}
        self.quote_reply: dict = {"policy_type": "weather", "peril": "cyclone", "coverage_amount": 10000,
                                  "weekly_income": 4000}

    def complete_json(self, system: str, user: str, operation: str) -> dict:
        self.calls.append((operation, user))
        if self.error:
            raise AppError(self.error)
        replies = {"explain": self.explain_reply, "check": self.check_reply, "complaint": self.complaint_reply,
                   "quote_extract": self.quote_reply}
        return dict(replies[operation])


class FakeRiskModel:
    def __init__(self) -> None:
        self.error: ErrorCode | None = None
        self.p_scam = 0.95

    def score(self, task: str, payload: object) -> ModelScore:
        if self.error:
            raise AppError(self.error)
        probs = dict.fromkeys(SCAM_LABELS, 0.0) | {"SCAM_DIGITAL_ARREST": self.p_scam, "SAFE_OTHER": 1 - self.p_scam}
        return ModelScore(task=task, label=max(probs, key=probs.get), probabilities=probs, model_id="fake",
                          latency_ms=1)


class FakeWeather:
    """Calm weather by default; set `values` (field -> reading) to make a day stormy, or `error` to fail."""

    def __init__(self) -> None:
        self.values: dict[str, float] = {}
        self.error: ErrorCode | None = None
        self.calls: list[tuple[float, float, list[str], int]] = []

    def daily_forecast(self, lat: float, lon: float, fields: list[str], days: int) -> list[DailyReading]:
        self.calls.append((lat, lon, fields, days))
        if self.error:
            raise AppError(self.error)
        today = date.today()
        return [DailyReading(day=today + timedelta(days=i), values={f: self.values.get(f, 1.0) for f in fields})
                for i in range(days)]


class ShieldFakes:
    def __init__(self) -> None:
        self.gnani, self.prune, self.risk = FakeGnani(), FakePrune(), FakeRiskModel()
        self.weather = FakeWeather()


@pytest.fixture
def shield(app, auth_client) -> ShieldFakes:
    fakes = ShieldFakes()
    app.dependency_overrides[get_gnani_client] = lambda: fakes.gnani
    app.dependency_overrides[get_prune_client] = lambda: fakes.prune
    app.dependency_overrides[get_risk_model_client] = lambda: fakes.risk
    app.dependency_overrides[get_weather_client] = lambda: fakes.weather
    return fakes


PRICING_MONTH = 4  # April: Puri cyclone 0.45% x season 2.8 = 1.26% a week (x1.2 for a fisherman = 1.512%)


@pytest.fixture(autouse=True)
def fixed_pricing_month(monkeypatch):
    """Quotes are priced for the current month; tests pin it so expected premiums never drift."""
    monkeypatch.setattr("app.services.quote_service.current_month", lambda: PRICING_MONTH)
