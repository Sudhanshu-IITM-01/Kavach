from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controllers import members_controller
from app.core.database import get_db
from app.core.pagination import Page, PageParamsDep
from app.middleware.auth import CurrentUser
from app.schemas.member import MemberCreate, MemberOut

router = APIRouter(tags=["members"])
DbSession = Annotated[Session, Depends(get_db)]


@router.post("/members", response_model=MemberOut, status_code=status.HTTP_201_CREATED)
def add_member(body: MemberCreate, user: CurrentUser, session: DbSession) -> MemberOut:
    return members_controller.add_member(body, user, session)


@router.get("/families/{family_id}/members", response_model=Page[MemberOut])
def list_members(family_id: int, user: CurrentUser, session: DbSession, params: PageParamsDep) -> Page[MemberOut]:
    return members_controller.list_members(family_id, user, session, params)
