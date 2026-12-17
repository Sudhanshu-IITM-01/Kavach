from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.pagination import PageParams


class BaseRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()

    def _page(self, query: Select, params: PageParams, *order_by: Any) -> tuple[list, int]:
        total = self._session.scalar(select(func.count()).select_from(query.subquery())) or 0
        items = self._session.scalars(query.order_by(*order_by).offset(params.offset).limit(params.page_size)).all()
        return list(items), total
