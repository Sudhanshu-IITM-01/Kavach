import pytest

from app.core.errors import AppError, ErrorCode
from app.core.pagination import Page, PageParams, resolve_page_params


def test_defaults_applied():
    assert resolve_page_params(None, None, 10, 50) == PageParams(page=1, page_size=10)


@pytest.mark.parametrize(("page", "size"), [(0, 10), (-1, 10), (1, 0), (1, 51)])
def test_out_of_range_rejected(page, size):
    with pytest.raises(AppError) as err:
        resolve_page_params(page, size, 10, 50)
    assert err.value.code is ErrorCode.VALIDATION_ERROR


def test_offset():
    assert PageParams(page=3, page_size=10).offset == 20


@pytest.mark.parametrize(("total", "pages"), [(0, 0), (1, 1), (10, 1), (11, 2), (25, 3)])
def test_total_pages(total, pages):
    page = Page[int].build([], PageParams(page=1, page_size=10), total)
    assert page.total_pages == pages and page.total == total
