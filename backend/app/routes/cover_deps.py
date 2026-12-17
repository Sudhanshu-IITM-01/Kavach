"""Shared dependencies for the Weather Cover routes (policies, triggers, payouts, wallet)."""
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.clients.gnani_client import GnaniClient, get_gnani_client
from app.clients.prune_client import PruneClient, get_prune_client
from app.clients.weather_client import WeatherClient, get_weather_client
from app.controllers.policies_controller import Context
from app.core.database import get_db


def get_context(request: Request, session: Annotated[Session, Depends(get_db)]) -> Context:
    return Context(session=session, settings=request.app.state.settings,
                   pricing_config=request.app.state.pricing_config)


Ctx = Annotated[Context, Depends(get_context)]
Gnani = Annotated[GnaniClient, Depends(get_gnani_client)]
Prune = Annotated[PruneClient, Depends(get_prune_client)]
Weather = Annotated[WeatherClient, Depends(get_weather_client)]
