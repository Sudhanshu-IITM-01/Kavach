from datetime import datetime

from sqlalchemy import select, update

from app.models import RefreshToken
from app.repositories.base import BaseRepository


class RefreshTokenRepository(BaseRepository):
    def add(self, token: RefreshToken) -> RefreshToken:
        self._session.add(token)
        self._session.flush()
        return token

    def get_by_hash(self, token_hash: str) -> RefreshToken | None:
        return self._session.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))

    def revoke_all_for_user(self, user_id: int, now: datetime) -> None:
        self._session.execute(update(RefreshToken)
                              .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
                              .values(revoked_at=now))
