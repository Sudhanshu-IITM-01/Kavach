"""Route dependencies that apply the rate limits. Auth routes count per client IP; credit-spending routes per user."""
from typing import Annotated

from fastapi import Depends, Request

from app.middleware.auth import CurrentUser


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def auth_rate_limit(request: Request) -> None:
    settings = request.app.state.settings
    request.app.state.rate_limiter.hit(f"auth:{request.url.path}:{_client_ip(request)}",
                                       settings.RATE_LIMIT_AUTH_PER_WINDOW)


def expensive_rate_limit(request: Request, user: CurrentUser) -> None:
    settings = request.app.state.settings
    request.app.state.rate_limiter.hit(f"cost:{request.scope['route'].path}:{user.id}",
                                       settings.RATE_LIMIT_EXPENSIVE_PER_WINDOW)


AuthLimit = Annotated[None, Depends(auth_rate_limit)]
ExpensiveLimit = Annotated[None, Depends(expensive_rate_limit)]
