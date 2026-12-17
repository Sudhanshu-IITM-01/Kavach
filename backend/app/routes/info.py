from fastapi import APIRouter, Request

from app.controllers import info_controller
from app.middleware.auth import CurrentUser
from app.schemas.info import RulesOut

router = APIRouter(prefix="/info", tags=["info"])


@router.get("/rules", response_model=RulesOut)
def rules(request: Request, user: CurrentUser) -> RulesOut:
    """The configured rules (safety score, discounts, cover limits, languages) for the in-app Info page."""
    return info_controller.rules(request.app.state.settings)
