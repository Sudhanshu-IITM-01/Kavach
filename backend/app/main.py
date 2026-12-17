"""App factory: settings, logging, database, middleware, error handlers, routers."""
import uuid

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.clients.ffmpeg_client import FfmpegClient
from app.clients.firebase_client import build_firebase_app
from app.clients.gnani_client import GnaniClient
from app.clients.prune_client import PruneClient
from app.clients.risk_model_client import RiskModelClient
from app.clients.weather_client import WeatherClient
from app.core.config import Settings, load_settings
from app.core.constants import API_PREFIX
from app.core.database import build_engine, build_session_factory
from app.core.error_handlers import register_error_handlers
from app.core.logging import configure_logging
from app.core.pricing_config import load_pricing_config
from app.core.rate_limit import RateLimiter
from app.middleware.request_id import RequestIdMiddleware
from app.middleware.request_logging import RequestLoggingMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware
from app.routes import audio, auth, calls, families, health, info, members, policies, triggers, wallet


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    configure_logging(settings.LOG_LEVEL)
    app = FastAPI(title="Raksha API", version="0.1.0")
    app.state.settings = settings
    app.state.engine = build_engine(settings.DATABASE_URL)
    app.state.session_factory = build_session_factory(app.state.engine)
    app.state.firebase_app = build_firebase_app(settings, name=f"raksha-{uuid.uuid4().hex}")
    app.state.gnani_client = GnaniClient(settings)
    app.state.prune_client = PruneClient(settings)
    app.state.risk_model_client = RiskModelClient(settings.RISK_MODEL_BASE_URL, settings.RISK_MODEL_TOKEN,
                                                     settings.PROVIDER_TIMEOUT_SECONDS)
    app.state.ffmpeg_client = FfmpegClient(settings.FFMPEG_PATH)
    app.state.weather_client = WeatherClient(settings)
    app.state.pricing_config = load_pricing_config(settings.PRICING_CONFIG_PATH)
    app.state.rate_limiter = RateLimiter(settings.RATE_LIMIT_WINDOW_SECONDS)

    app.add_middleware(SecurityHeadersMiddleware, hsts=settings.HSTS_ENABLED)
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(CORSMiddleware, allow_origins=settings.CORS_ORIGINS, allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Request-ID"])
    app.add_middleware(RequestIdMiddleware)
    register_error_handlers(app)
    for router in (health.router, auth.router, families.router, members.router, calls.router, audio.router,
                   policies.router, triggers.router, wallet.router, info.router):
        app.include_router(router, prefix=API_PREFIX)
    return app
