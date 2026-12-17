from typing import Annotated

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.controllers import calls_controller
from app.core.database import get_db
from app.middleware.auth import CurrentUser

router = APIRouter(prefix="/audio", tags=["audio"])
MEDIA_TYPES = {"wav": "audio/wav", "mp3": "audio/mpeg", "ogg": "audio/ogg", "flac": "audio/flac",
               "aac": "audio/aac", "m4a": "audio/mp4"}


@router.get("/{file_id}")
def get_audio(file_id: str, request: Request, user: CurrentUser,
              session: Annotated[Session, Depends(get_db)]) -> FileResponse:
    path = calls_controller.audio_path(file_id, user, session, request.app.state.settings)
    return FileResponse(path, media_type=MEDIA_TYPES[path.suffix.lstrip(".")])
