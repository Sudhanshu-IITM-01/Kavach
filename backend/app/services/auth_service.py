"""Signup (verified phone + PIN + family), PIN login with DB-backed lockout, refresh, logout."""
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

import bcrypt

from app.core.config import Settings
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import Family, User
from app.repositories.family_repository import FamilyRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import RegisterRequest
from app.services.phone_verification_service import PhoneVerificationService
from app.services.token_service import TokenService, utc_now

log = get_logger("auth")


@dataclass(frozen=True)
class AuthSession:
    user: User
    access_token: str
    refresh_token: str


class AuthService:
    def __init__(self, settings: Settings, users: UserRepository, families: FamilyRepository,
                 tokens: TokenService, clock: Callable[[], datetime] = utc_now) -> None:
        self._settings = settings
        self._users = users
        self._families = families
        self._tokens = tokens
        self._clock = clock

    def register(self, request: RegisterRequest, phone_verification: PhoneVerificationService) -> AuthSession:
        self._check_pin_format(request.pin)
        verified = phone_verification.verify(request.firebase_id_token)
        if self._users.get_by_phone(verified.phone) or self._users.get_by_firebase_uid(verified.uid):
            raise AppError(ErrorCode.AUTH_PHONE_TAKEN)
        family = self._families.add(Family(name=request.family.name, district=request.family.district,
                                           preferred_language=request.family.preferred_language))
        user = self._users.add(User(phone=verified.phone, name=request.name, pin_hash=self._hash_pin(request.pin),
                                    phone_verified=True, firebase_uid=verified.uid, failed_pin_attempts=0,
                                    family_id=family.id))
        session = self._issue(user)
        self._users.commit()
        log.info("user_registered", user_id=user.id, family_id=family.id)
        return session

    def login(self, phone: str, pin: str) -> AuthSession:
        user = self._users.get_by_phone(phone)
        if user is None:
            self._hash_pin(pin)  # same bcrypt cost as a real check, so timing doesn't reveal registered numbers
            raise AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, "unknown phone")
        now = self._clock()
        if user.locked_until is not None and user.locked_until > now:
            raise AppError(ErrorCode.AUTH_ACCOUNT_LOCKED)
        if not bcrypt.checkpw(pin.encode(), user.pin_hash.encode()):
            self._record_failure(user, now)
        user.failed_pin_attempts = 0
        user.locked_until = None
        session = self._issue(user)
        self._users.commit()
        log.info("user_logged_in", user_id=user.id)
        return session

    def refresh(self, raw_refresh: str) -> tuple[str, str]:
        rotated = self._tokens.rotate(raw_refresh)
        if self._users.get(rotated.user_id) is None:
            raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "user no longer exists")
        access = self._tokens.issue_access(rotated.user_id)
        self._users.commit()
        return access, rotated.refresh_token

    def logout(self, raw_refresh: str) -> None:
        self._tokens.revoke(raw_refresh)
        self._users.commit()

    def me(self, user: User) -> tuple[User, Family | None]:
        family = self._families.get(user.family_id) if user.family_id is not None else None
        return user, family

    def _record_failure(self, user: User, now: datetime) -> None:
        user.failed_pin_attempts += 1
        locked = user.failed_pin_attempts >= self._settings.PIN_MAX_ATTEMPTS
        if locked:
            user.locked_until = now + timedelta(minutes=self._settings.PIN_LOCK_MINUTES)
            user.failed_pin_attempts = 0
        self._users.commit()
        log.warning("pin_failed", user_id=user.id, locked=locked)
        raise AppError(ErrorCode.AUTH_ACCOUNT_LOCKED if locked else ErrorCode.AUTH_INVALID_CREDENTIALS)

    def _issue(self, user: User) -> AuthSession:
        return AuthSession(user=user, access_token=self._tokens.issue_access(user.id),
                       refresh_token=self._tokens.issue_refresh(user.id))

    def _check_pin_format(self, pin: str) -> None:
        if not (pin.isascii() and pin.isdigit()
                and self._settings.PIN_MIN_LENGTH <= len(pin) <= self._settings.PIN_MAX_LENGTH):
            raise AppError(ErrorCode.VALIDATION_ERROR, "PIN must be digits within the allowed length")

    def _hash_pin(self, pin: str) -> str:
        return bcrypt.hashpw(pin.encode(), bcrypt.gensalt(rounds=self._settings.BCRYPT_ROUNDS)).decode()
