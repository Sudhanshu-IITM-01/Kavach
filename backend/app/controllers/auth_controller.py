"""Glue between HTTP and AuthService: builds services, sets and clears the refresh cookie."""
from fastapi import Request, Response
from sqlalchemy.orm import Session

from app.clients.firebase_client import FirebaseClient
from app.core.config import Settings
from app.core.constants import AUTH_PATH
from app.core.errors import AppError, ErrorCode
from app.models import User
from app.repositories.family_repository import FamilyRepository
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AccessTokenResponse, AuthResponse, LoginRequest, MeResponse, RegisterRequest, UserOut
from app.schemas.family import FamilyOut
from app.services.auth_service import AuthService, AuthSession
from app.services.phone_verification_service import PhoneVerificationService
from app.services.token_service import TokenService

SECONDS_PER_DAY = 86_400


def _service(settings: Settings, session: Session) -> AuthService:
    return AuthService(settings, UserRepository(session), FamilyRepository(session),
                       TokenService(settings, RefreshTokenRepository(session)))


def _set_cookie(response: Response, settings: Settings, raw: str) -> None:
    response.set_cookie(settings.REFRESH_COOKIE_NAME, raw, max_age=settings.JWT_REFRESH_TTL_DAYS * SECONDS_PER_DAY,
                        httponly=True, secure=settings.REFRESH_COOKIE_SECURE,
                        samesite=settings.REFRESH_COOKIE_SAMESITE, path=AUTH_PATH)


def _clear_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(settings.REFRESH_COOKIE_NAME, httponly=True, secure=settings.REFRESH_COOKIE_SECURE,
                           samesite=settings.REFRESH_COOKIE_SAMESITE, path=AUTH_PATH)


def _read_cookie(request: Request, settings: Settings) -> str:
    raw = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if not raw:
        raise AppError(ErrorCode.AUTH_TOKEN_MISSING, "no refresh cookie")
    return raw


def _respond(auth: AuthSession, response: Response, settings: Settings) -> AuthResponse:
    _set_cookie(response, settings, auth.refresh_token)
    return AuthResponse(access_token=auth.access_token, user=UserOut.model_validate(auth.user))


def register(body: RegisterRequest, settings: Settings, session: Session, firebase: FirebaseClient,
             response: Response) -> AuthResponse:
    auth = _service(settings, session).register(body, PhoneVerificationService(firebase))
    return _respond(auth, response, settings)


def login(body: LoginRequest, settings: Settings, session: Session, response: Response) -> AuthResponse:
    return _respond(_service(settings, session).login(body.phone, body.pin), response, settings)


def refresh(request: Request, settings: Settings, session: Session, response: Response) -> AccessTokenResponse:
    access, new_refresh = _service(settings, session).refresh(_read_cookie(request, settings))
    _set_cookie(response, settings, new_refresh)
    return AccessTokenResponse(access_token=access)


def logout(request: Request, settings: Settings, session: Session, response: Response) -> None:
    raw = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if raw:
        _service(settings, session).logout(raw)
    _clear_cookie(response, settings)


def me(user: User, settings: Settings, session: Session) -> MeResponse:
    current, family = _service(settings, session).me(user)
    return MeResponse(user=UserOut.model_validate(current),
                      family=FamilyOut.model_validate(family) if family else None)
