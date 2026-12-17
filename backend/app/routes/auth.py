from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.clients.firebase_client import FirebaseClient, get_firebase_client
from app.controllers import auth_controller
from app.core.database import get_db
from app.middleware.auth import CurrentUser
from app.routes.limits import AuthLimit
from app.schemas.auth import AccessTokenResponse, AuthResponse, LoginRequest, MeResponse, RegisterRequest

router = APIRouter(prefix="/auth", tags=["auth"])
Db = Annotated[Session, Depends(get_db)]


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, request: Request, response: Response, session: Db, _: AuthLimit,
             firebase: Annotated[FirebaseClient, Depends(get_firebase_client)]) -> AuthResponse:
    return auth_controller.register(body, request.app.state.settings, session, firebase, response)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, request: Request, response: Response, session: Db, _: AuthLimit) -> AuthResponse:
    return auth_controller.login(body, request.app.state.settings, session, response)


@router.post("/refresh", response_model=AccessTokenResponse)
def refresh(request: Request, response: Response, session: Db, _: AuthLimit) -> AccessTokenResponse:
    return auth_controller.refresh(request, request.app.state.settings, session, response)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, session: Db) -> None:
    auth_controller.logout(request, request.app.state.settings, session, response)


@router.get("/me", response_model=MeResponse)
def me(user: CurrentUser, request: Request, session: Db) -> MeResponse:
    return auth_controller.me(user, request.app.state.settings, session)
