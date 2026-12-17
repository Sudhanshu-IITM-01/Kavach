from sqlalchemy import select

from app.models import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    def get(self, user_id: int) -> User | None:
        return self._session.get(User, user_id)

    def get_by_phone(self, phone: str) -> User | None:
        return self._session.scalar(select(User).where(User.phone == phone))

    def get_by_firebase_uid(self, firebase_uid: str) -> User | None:
        return self._session.scalar(select(User).where(User.firebase_uid == firebase_uid))

    def add(self, user: User) -> User:
        self._session.add(user)
        self._session.flush()
        return user
