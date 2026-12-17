"""Pagination contract: request page/page_size, response {items, page, page_size, total, total_pages}."""
import math
from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Query, Request
from pydantic import BaseModel


class PageParams(BaseModel):
    page: int
    page_size: int

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class Page[T](BaseModel):
    items: list[T]
    page: int
    page_size: int
    total: int
    total_pages: int

    @classmethod
    def build(cls, items: list[T], params: PageParams, total: int) -> "Page[T]":
        return cls(items=items, page=params.page, page_size=params.page_size, total=total,
                   total_pages=math.ceil(total / params.page_size) if total else 0)


def resolve_page_params(page: int | None, page_size: int | None, default: int, maximum: int) -> PageParams:
    from app.core.errors import AppError, ErrorCode

    resolved_page = 1 if page is None else page
    resolved_size = default if page_size is None else page_size
    if resolved_page < 1 or resolved_size < 1 or resolved_size > maximum:
        raise AppError(ErrorCode.VALIDATION_ERROR, f"page>=1 and 1<=page_size<={maximum}")
    return PageParams(page=resolved_page, page_size=resolved_size)


def page_params_dependency() -> Callable[..., PageParams]:
    def _dep(request: Request, page: Annotated[int | None, Query()] = None,
             page_size: Annotated[int | None, Query()] = None) -> PageParams:
        settings = request.app.state.settings
        return resolve_page_params(page, page_size, settings.PAGE_SIZE_DEFAULT, settings.PAGE_SIZE_MAX)

    return _dep


PageParamsDep = Annotated[PageParams, Depends(page_params_dependency())]
