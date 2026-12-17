from app.core.errors import CATALOGUE, AppError, ErrorCode


def test_every_code_has_a_spec():
    assert set(CATALOGUE) == set(ErrorCode)


def test_general_code_is_500():
    assert CATALOGUE[ErrorCode.RAKSHA_INTERNAL_ERROR].status == 500


def test_app_error_exposes_status_and_message():
    err = AppError(ErrorCode.AUTH_ACCOUNT_LOCKED, "user 1")
    assert (err.status, err.message, err.detail) == (423, "Too many wrong PINs. Try again later.", "user 1")
