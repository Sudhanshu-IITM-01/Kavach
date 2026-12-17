"""Thin adapter over Firebase Admin: verify a phone-auth ID token. Never logs the token."""
import time
from dataclasses import dataclass
from pathlib import Path

import firebase_admin
from fastapi import Request
from firebase_admin import auth, credentials
from firebase_admin.exceptions import FirebaseError

from app.core.config import Settings
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger

log = get_logger("firebase")

_REJECTED = (auth.InvalidIdTokenError, auth.ExpiredIdTokenError, auth.RevokedIdTokenError,
             auth.UserDisabledError, ValueError)


@dataclass(frozen=True)
class VerifiedPhone:
    uid: str
    phone: str


class FirebaseClient:
    def __init__(self, app: firebase_admin.App) -> None:
        self._app = app

    def verify_id_token(self, id_token: str) -> VerifiedPhone:
        started = time.perf_counter()
        try:
            claims = auth.verify_id_token(id_token, app=self._app, check_revoked=True)
        except _REJECTED as exc:
            self._log("rejected", started, error_type=type(exc).__name__)
            raise AppError(ErrorCode.AUTH_PHONE_NOT_VERIFIED, type(exc).__name__) from exc
        except (auth.CertificateFetchError, FirebaseError) as exc:
            self._log("provider_error", started, error_type=type(exc).__name__)
            raise AppError(ErrorCode.AUTH_PROVIDER_ERROR, type(exc).__name__) from exc
        phone = claims.get("phone_number")
        if not phone:
            self._log("no_phone", started)
            raise AppError(ErrorCode.AUTH_PHONE_NOT_VERIFIED, "token has no phone_number")
        self._log("verified", started)
        return VerifiedPhone(uid=claims["uid"], phone=phone)

    @staticmethod
    def _log(outcome: str, started: float, **fields: object) -> None:
        log.info("firebase_verify", outcome=outcome, latency_ms=round((time.perf_counter() - started) * 1000), **fields)


def build_firebase_app(settings: Settings, name: str) -> firebase_admin.App:
    """Create a named Firebase Admin app from the service-account file. Fails at startup if the file is missing."""
    path = Path(settings.FIREBASE_SERVICE_ACCOUNT_PATH)
    if not path.is_file():
        raise RuntimeError(f"FIREBASE_SERVICE_ACCOUNT_PATH does not exist: {path}")
    return firebase_admin.initialize_app(credentials.Certificate(str(path)),
                                         {"projectId": settings.FIREBASE_PROJECT_ID}, name=name)


def get_firebase_client(request: Request) -> FirebaseClient:
    return FirebaseClient(request.app.state.firebase_app)
