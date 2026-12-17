from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.clients.gnani_client import GnaniClient, get_gnani_client
from app.clients.prune_client import PruneClient, get_prune_client
from app.clients.risk_model_client import RiskModelClient, get_risk_model_client
from app.controllers import calls_controller
from app.controllers.calls_controller import Providers
from app.core.database import get_db
from app.core.pagination import Page, PageParamsDep
from app.middleware.auth import CurrentUser
from app.models.enums import Verdict
from app.routes.limits import ExpensiveLimit
from app.schemas.call import CallOut, CallSummary, ReportOut

router = APIRouter(prefix="/calls", tags=["calls"])
DbSession = Annotated[Session, Depends(get_db)]


@router.post("/analyze", response_model=CallOut, status_code=status.HTTP_201_CREATED)
def analyze_call(request: Request, user: CurrentUser, session: DbSession, _: ExpensiveLimit,
                 gnani: Annotated[GnaniClient, Depends(get_gnani_client)],
                 prune: Annotated[PruneClient, Depends(get_prune_client)],
                 risk_model: Annotated[RiskModelClient, Depends(get_risk_model_client)],
                 member_id: Annotated[int, Form()], audio: Annotated[UploadFile | None, File()] = None) -> CallOut:
    settings = request.app.state.settings
    # Read one byte past the limit so an oversize upload is detected without loading all of it.
    data = audio.file.read(settings.AUDIO_MAX_BYTES + 1) if audio is not None else None
    providers = Providers(gnani=gnani, prune=prune, risk_model=risk_model, ffmpeg=request.app.state.ffmpeg_client)
    return calls_controller.analyze(member_id, data, user, session, settings, providers)


@router.get("", response_model=Page[CallSummary])
def list_calls(user: CurrentUser, session: DbSession, params: PageParamsDep,
               member_id: Annotated[int | None, Query()] = None,
               verdict: Annotated[Verdict | None, Query()] = None) -> Page[CallSummary]:
    return calls_controller.list_calls(user, session, params, member_id, verdict)


@router.get("/{call_id}", response_model=CallOut)
def get_call(call_id: int, user: CurrentUser, session: DbSession) -> CallOut:
    return calls_controller.get_call(call_id, user, session)


@router.post("/{call_id}/report", response_model=ReportOut)
def report_call(call_id: int, user: CurrentUser, session: DbSession, _: ExpensiveLimit,
                prune: Annotated[PruneClient, Depends(get_prune_client)]) -> ReportOut:
    return calls_controller.report(call_id, user, session, prune)
