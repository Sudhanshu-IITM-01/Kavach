import pytest
from sqlalchemy.exc import OperationalError

from app.core.errors import AppError, ErrorCode
from app.services.health_service import HealthService


class _Repo:
    def __init__(self, fail: bool) -> None:
        self.fail = fail

    def ping(self) -> None:
        if self.fail:
            raise OperationalError("SELECT 1", {}, Exception("down"))


def test_ok():
    assert HealthService(_Repo(False)).check().status == "ok"


def test_database_down_maps_to_503_code():
    with pytest.raises(AppError) as err:
        HealthService(_Repo(True)).check()
    assert err.value.code is ErrorCode.DATABASE_UNAVAILABLE and err.value.status == 503
