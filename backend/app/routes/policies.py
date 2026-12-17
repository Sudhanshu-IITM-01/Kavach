from typing import Annotated

from fastapi import APIRouter, File, Form, Query, Request, UploadFile, status

from app.controllers import policies_controller
from app.core.errors import AppError, ErrorCode
from app.core.pagination import Page, PageParamsDep
from app.middleware.auth import CurrentUser
from app.models.enums import PolicyStatus
from app.routes.cover_deps import Ctx, Gnani, Prune, Weather
from app.routes.limits import ExpensiveLimit
from app.schemas.policy import PolicyOut

router = APIRouter(prefix="/policies", tags=["policies"])


@router.post("/quote", response_model=PolicyOut, status_code=status.HTTP_201_CREATED)
def quote(request: Request, ctx: Ctx, user: CurrentUser, gnani: Gnani, prune: Prune, weather: Weather,
          _: ExpensiveLimit, member_id: Annotated[int, Form()], text: Annotated[str | None, Form()] = None,
          audio: Annotated[UploadFile | None, File()] = None) -> PolicyOut:
    """A refused quote is still 201: the policy is saved with status refused and a refusal_reason."""
    if text is not None and len(text) > ctx.settings.QUOTE_TEXT_MAX_CHARS:
        raise AppError(ErrorCode.VALIDATION_ERROR, "quote text too long")
    data = audio.file.read(ctx.settings.AUDIO_MAX_BYTES + 1) if audio is not None else None
    return policies_controller.quote(ctx, user, member_id, text, data, gnani, prune, weather,
                                     request.app.state.ffmpeg_client)


@router.post("/{policy_id}/activate", response_model=PolicyOut)
def activate(policy_id: int, ctx: Ctx, user: CurrentUser) -> PolicyOut:
    return policies_controller.activate(ctx, user, policy_id)


@router.get("", response_model=Page[PolicyOut])
def list_policies(ctx: Ctx, user: CurrentUser, params: PageParamsDep,
                  member_id: Annotated[int | None, Query()] = None,
                  policy_status: Annotated[PolicyStatus | None, Query(alias="status")] = None) -> Page[PolicyOut]:
    return policies_controller.list_policies(ctx, user, params, member_id, policy_status)


@router.get("/{policy_id}", response_model=PolicyOut)
def get_policy(policy_id: int, ctx: Ctx, user: CurrentUser) -> PolicyOut:
    return policies_controller.get_policy(ctx, user, policy_id)
