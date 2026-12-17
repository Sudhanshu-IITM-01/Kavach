"""Map every exception to the standard error body {error: {code, message, request_id}}."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.errors import CATALOGUE, AppError, ErrorCode
from app.core.logging import get_logger

log = get_logger("errors")


def _body(code: ErrorCode, request: Request) -> dict:
    return {"error": {"code": code.value, "message": CATALOGUE[code].message,
                      "request_id": getattr(request.state, "request_id", None)}}


def error_response(code: ErrorCode, request: Request, headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(status_code=CATALOGUE[code].status, content=_body(code, request), headers=headers)


async def _app_error(request: Request, exc: AppError) -> JSONResponse:
    log.warning("app_error", code=exc.code.value, detail=exc.detail, path=request.url.path)
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after is not None else None
    return error_response(exc.code, request, headers)


def _safe_errors(exc: RequestValidationError) -> list[dict[str, object]]:
    """Which field failed and why, never the submitted value (it may be a PIN, phone or token)."""
    return [{"loc": list(err.get("loc", ())), "type": err.get("type")} for err in exc.errors()]


async def _validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    log.info("validation_error", path=request.url.path, errors=_safe_errors(exc))
    return error_response(ErrorCode.VALIDATION_ERROR, request)


async def _http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    log.info("http_error", path=request.url.path, status=exc.status_code)
    by_status = {404: ErrorCode.ROUTE_NOT_FOUND, 405: ErrorCode.METHOD_NOT_ALLOWED}
    if exc.status_code in by_status:
        return error_response(by_status[exc.status_code], request)
    return error_response(ErrorCode.RAKSHA_INTERNAL_ERROR, request)


async def _unhandled(request: Request, exc: Exception) -> JSONResponse:
    log.exception("unhandled_error", path=request.url.path, error_type=type(exc).__name__)
    return error_response(ErrorCode.RAKSHA_INTERNAL_ERROR, request)


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, _app_error)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.add_exception_handler(StarletteHTTPException, _http_error)
    app.add_exception_handler(Exception, _unhandled)
