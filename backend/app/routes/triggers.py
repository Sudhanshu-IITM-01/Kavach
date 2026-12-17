from fastapi import APIRouter

from app.controllers import policies_controller
from app.middleware.auth import CurrentUser
from app.routes.cover_deps import Ctx, Gnani, Weather
from app.schemas.policy import EvaluateOut, SimulateIn, TriggerResultOut

router = APIRouter(prefix="/triggers", tags=["triggers"])


@router.post("/simulate", response_model=TriggerResultOut)
def simulate(body: SimulateIn, ctx: Ctx, user: CurrentUser, gnani: Gnani, weather: Weather) -> TriggerResultOut:
    """Demo only (TRIGGER_SIMULATION_ENABLED). Without a value, the reading equals the peril's threshold."""
    return policies_controller.simulate(ctx, body.district, body.peril, body.value, gnani, weather)


@router.post("/evaluate", response_model=EvaluateOut)
def evaluate(ctx: Ctx, user: CurrentUser, gnani: Gnani, weather: Weather) -> EvaluateOut:
    """Checks today's WeatherAPI.com reading for every district and peril with active cover. Safe to repeat."""
    return policies_controller.evaluate(ctx, gnani, weather)
