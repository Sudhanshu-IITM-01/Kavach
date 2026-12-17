"""Run the risk-model service: uv run --group serve python -m serve"""
import logging

import uvicorn

from common.settings import ServeSettings
from serve.app import create_app
from serve.model import LoraLabelScorer

settings = ServeSettings()  # type: ignore[call-arg]
logging.basicConfig(level=logging.INFO, format="%(message)s")
app = create_app(LoraLabelScorer(settings.RISK_BASE_MODEL, settings.RISK_ADAPTER_DIR, settings.RISK_MODEL_DEVICE,
                                        settings.RISK_MODEL_DTYPE), settings.RISK_MODEL_TOKEN)
uvicorn.run(app, host="127.0.0.1", port=settings.RISK_MODEL_PORT)
