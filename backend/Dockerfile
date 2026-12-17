# Raksha API for Render: Python 3.12 + ffmpeg (call audio is converted and chunked before speech-to-text).
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
WORKDIR /app

# Dependencies first, so code changes don't reinstall them.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
COPY config ./config
COPY scripts ./scripts

ENV PATH="/app/.venv/bin:$PATH"
RUN useradd --create-home raksha && mkdir -p /app/audio_storage && chown -R raksha /app/audio_storage
USER raksha

# Render sets PORT. Migrations run on every start (free plan has no pre-deploy step); they are idempotent.
# Proxy headers: the client IP comes from X-Forwarded-For (Render's proxy), which the rate limiter keys on.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:create_app --factory --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips '*'"]
