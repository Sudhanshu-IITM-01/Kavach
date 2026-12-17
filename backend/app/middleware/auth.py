"""Auth dependency: decode the Bearer access token and load the current user."""
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import AppError, ErrorCode
from app.models import User
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.repositories.user_repository import UserRepository
from app.services.token_service import TokenService

_SCHEME = "bearer"


def _bearer_token(request: Request) -> str:
    header = request.headers.get("Authorization")
    if not header:
        raise AppError(ErrorCode.AUTH_TOKEN_MISSING)
    scheme, _, token = header.partition(" ")
    if scheme.lower() != _SCHEME or not token.strip():
        raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "malformed Authorization header")
    return token.strip()


def get_current_user(request: Request, session: Annotated[Session, Depends(get_db)]) -> User:
    token = _bearer_token(request)
    user_id = TokenService(request.app.state.settings, RefreshTokenRepository(session)).decode_access(token)
    user = UserRepository(session).get(user_id)
    if user is None:
        raise AppError(ErrorCode.AUTH_TOKEN_INVALID, "user no longer exists")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
