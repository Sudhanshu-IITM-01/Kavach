"""Access JWTs and rotating, hash-only refresh tokens (with reuse detection)."""
import hashlib
import secrets
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt

from app.core.config import Settings
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import RefreshToken
from app.repositories.refresh_token_repository import RefreshTokenRepository

log = get_logger("tokens")

ACCESS_TYPE = "access"


def utc_now() -> datetime:
    return datetime.now(UTC)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


@dataclass(frozen=True)
class RotatedToken:
    user_id: int
    refresh_token: str


class TokenService:
    def __init__(self, settings: Settings, repository: RefreshTokenRepository,
                 clock: Callable[[], datetime] = utc_now) -> None:
        self._settings = settings
        self._repository = repository
        self._clock = clock

    def issue_access(self, user_id: int) -> str:
        now = self._clock()
        claims = {"sub": str(user_id), "type": ACCESS_TYPE, "iat": now, "jti": uuid.uuid4().hex,
                  "exp": now + timedelta(minutes=self._settings.JWT_ACCESS_TTL_MINUTES)}
        return jwt.encode(claims, self._settings.JWT_SECRET, algorithm=self._settings.JWT_ALGORITHM)

    def decode_access(self, token: str) -> int:
        try:
            claims = jwt.decode(token, self._settings.JWT_SECRET, algorithms=[self._settings.JWT_ALGORITHM],
                                options={"require": ["sub", "exp", "iat", "type"]})
        except jwt.ExpiredSignatureError as exc:
            raise AppError(ErrorCode.AUTH_TOKEN_EXPIRED) from exc
        except jwt.PyJWTError as exc:
            raise AppError(ErrorCode.AUTH_TOKEN_INVALID, type(exc).__name__) from exc
        if claims["type"] != ACCESS_TYPE or not str(claims["sub"]).isdigit():
            raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "wrong token type or subject")
        return int(claims["sub"])

    def issue_refresh(self, user_id: int) -> str:
        raw = secrets.token_urlsafe(48)
        expires_at = self._clock() + timedelta(days=self._settings.JWT_REFRESH_TTL_DAYS)
        self._repository.add(RefreshToken(user_id=user_id, token_hash=hash_token(raw), expires_at=expires_at))
        return raw

    def rotate(self, raw: str) -> RotatedToken:
        """Revoke the presented refresh token and issue a new one. Commits before raising on reuse."""
        now = self._clock()
        stored = self._repository.get_by_hash(hash_token(raw))
        if stored is None:
            raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "unknown refresh token")
        if stored.revoked_at is not None:
            log.warning("refresh_token_reuse", user_id=stored.user_id)
            self._repository.revoke_all_for_user(stored.user_id, now)
            self._repository.commit()
            raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "refresh token reused")
        if stored.expires_at <= now:
            raise AppError(ErrorCode.AUTH_TOKEN_EXPIRED, "refresh token expired")
        stored.revoked_at = now
        return RotatedToken(user_id=stored.user_id, refresh_token=self.issue_refresh(stored.user_id))

    def revoke(self, raw: str) -> None:
        stored = self._repository.get_by_hash(hash_token(raw))
        if stored is not None and stored.revoked_at is None:
            stored.revoked_at = self._clock()
