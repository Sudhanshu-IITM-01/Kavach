"""Delete call recordings older than AUDIO_RETENTION_DAYS. The call record (transcript, verdict, red flags) and the
spoken warning stay; audio_path becomes null. Idempotent. Phase 8 runs it daily.
Run: uv run python -m scripts.purge_audio
"""
from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.core.config import Settings, load_settings
from app.core.database import build_engine, build_session_factory
from app.core.logging import configure_logging, get_logger
from app.repositories.call_analysis_repository import CallAnalysisRepository
from app.services.audio_storage_service import AudioStorageService

log = get_logger("purge_audio")


def purge(session: Session, settings: Settings, now: datetime) -> int:
    cutoff = now - timedelta(days=settings.AUDIO_RETENTION_DAYS)
    calls = CallAnalysisRepository(session)
    storage = AudioStorageService(settings.AUDIO_STORAGE_DIR, settings.AUDIO_MAX_BYTES, settings.AUDIO_ALLOWED_TYPES)
    expired = calls.with_audio_before(cutoff)
    for call in expired:
        storage.delete(call.audio_path)
        call.audio_path = None
    calls.commit()
    return len(expired)


def main() -> None:
    settings = load_settings()
    configure_logging(settings.LOG_LEVEL)
    engine = build_engine(settings.DATABASE_URL)
    with build_session_factory(engine)() as session:
        count = purge(session, settings, datetime.now(UTC))
    log.info("audio_purged", recordings=count, retention_days=settings.AUDIO_RETENTION_DAYS)
    engine.dispose()


if __name__ == "__main__":
    main()
