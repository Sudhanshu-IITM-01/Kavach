"""Central error-code catalogue. RAKSHA_INTERNAL_ERROR is the general code for unknown errors."""
from dataclasses import dataclass
from enum import StrEnum


class ErrorCode(StrEnum):
    VALIDATION_ERROR = "VALIDATION_ERROR"
    AUDIO_MISSING = "AUDIO_MISSING"
    AUDIO_UNSUPPORTED_FORMAT = "AUDIO_UNSUPPORTED_FORMAT"
    AUDIO_TOO_LARGE = "AUDIO_TOO_LARGE"
    AUDIO_TOO_LONG = "AUDIO_TOO_LONG"
    AUDIO_NO_SPEECH = "AUDIO_NO_SPEECH"
    FAMILY_NOT_FOUND = "FAMILY_NOT_FOUND"
    MEMBER_NOT_FOUND = "MEMBER_NOT_FOUND"
    CALL_NOT_FOUND = "CALL_NOT_FOUND"
    POLICY_NOT_FOUND = "POLICY_NOT_FOUND"
    AUDIO_NOT_FOUND = "AUDIO_NOT_FOUND"
    AUTH_PHONE_NOT_VERIFIED = "AUTH_PHONE_NOT_VERIFIED"
    AUTH_INVALID_CREDENTIALS = "AUTH_INVALID_CREDENTIALS"
    AUTH_TOKEN_MISSING = "AUTH_TOKEN_MISSING"
    AUTH_TOKEN_INVALID = "AUTH_TOKEN_INVALID"
    AUTH_TOKEN_EXPIRED = "AUTH_TOKEN_EXPIRED"
    AUTH_FORBIDDEN = "AUTH_FORBIDDEN"
    AUTH_PHONE_TAKEN = "AUTH_PHONE_TAKEN"
    AUTH_ACCOUNT_LOCKED = "AUTH_ACCOUNT_LOCKED"
    AUTH_PROVIDER_ERROR = "AUTH_PROVIDER_ERROR"
    POLICY_INVALID_STATE = "POLICY_INVALID_STATE"
    INSUFFICIENT_WALLET_BALANCE = "INSUFFICIENT_WALLET_BALANCE"
    QUOTE_DETAILS_MISSING = "QUOTE_DETAILS_MISSING"
    QUOTE_INPUT_MISSING = "QUOTE_INPUT_MISSING"
    WALLET_TOPUP_TOO_LARGE = "WALLET_TOPUP_TOO_LARGE"
    TRIGGER_SIMULATION_DISABLED = "TRIGGER_SIMULATION_DISABLED"
    TRIGGER_UNKNOWN_AREA = "TRIGGER_UNKNOWN_AREA"
    STT_PROVIDER_ERROR = "STT_PROVIDER_ERROR"
    TTS_PROVIDER_ERROR = "TTS_PROVIDER_ERROR"
    LLM_PROVIDER_ERROR = "LLM_PROVIDER_ERROR"
    RISK_MODEL_ERROR = "RISK_MODEL_ERROR"
    WEATHER_PROVIDER_ERROR = "WEATHER_PROVIDER_ERROR"
    PROVIDER_TIMEOUT = "PROVIDER_TIMEOUT"
    DATABASE_UNAVAILABLE = "DATABASE_UNAVAILABLE"
    ROUTE_NOT_FOUND = "ROUTE_NOT_FOUND"
    METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED"
    RATE_LIMITED = "RATE_LIMITED"
    RAKSHA_INTERNAL_ERROR = "RAKSHA_INTERNAL_ERROR"


@dataclass(frozen=True)
class ErrorSpec:
    status: int
    message: str


_NOT_FOUND = "The requested resource was not found"
_RELOGIN = "Please log in again"

CATALOGUE: dict[ErrorCode, ErrorSpec] = {
    ErrorCode.VALIDATION_ERROR: ErrorSpec(422, "Request data is invalid"),
    ErrorCode.AUDIO_MISSING: ErrorSpec(400, "No audio file was uploaded"),
    ErrorCode.AUDIO_UNSUPPORTED_FORMAT: ErrorSpec(415, "Audio format not supported"),
    ErrorCode.AUDIO_TOO_LARGE: ErrorSpec(413, "Audio exceeds the allowed size"),
    ErrorCode.AUDIO_TOO_LONG: ErrorSpec(413, "Audio is longer than the allowed duration"),
    ErrorCode.AUDIO_NO_SPEECH: ErrorSpec(422, "No speech was found in the recording"),
    ErrorCode.FAMILY_NOT_FOUND: ErrorSpec(404, _NOT_FOUND),
    ErrorCode.MEMBER_NOT_FOUND: ErrorSpec(404, _NOT_FOUND),
    ErrorCode.CALL_NOT_FOUND: ErrorSpec(404, _NOT_FOUND),
    ErrorCode.POLICY_NOT_FOUND: ErrorSpec(404, _NOT_FOUND),
    ErrorCode.AUDIO_NOT_FOUND: ErrorSpec(404, _NOT_FOUND),
    ErrorCode.AUTH_PHONE_NOT_VERIFIED: ErrorSpec(401, "Phone verification failed or expired"),
    ErrorCode.AUTH_INVALID_CREDENTIALS: ErrorSpec(401, "Incorrect phone number or PIN"),
    ErrorCode.AUTH_TOKEN_MISSING: ErrorSpec(401, _RELOGIN),
    ErrorCode.AUTH_TOKEN_INVALID: ErrorSpec(401, _RELOGIN),
    ErrorCode.AUTH_TOKEN_EXPIRED: ErrorSpec(401, _RELOGIN),
    ErrorCode.AUTH_FORBIDDEN: ErrorSpec(403, "You do not have access to this resource"),
    ErrorCode.AUTH_PHONE_TAKEN: ErrorSpec(409, "This phone number is already registered"),
    ErrorCode.AUTH_ACCOUNT_LOCKED: ErrorSpec(423, "Too many wrong PINs. Try again later."),
    ErrorCode.AUTH_PROVIDER_ERROR: ErrorSpec(502, "Phone verification service failed"),
    ErrorCode.POLICY_INVALID_STATE: ErrorSpec(409, "The policy cannot change from its current status"),
    ErrorCode.INSUFFICIENT_WALLET_BALANCE: ErrorSpec(409, "The wallet balance is too low for this premium"),
    ErrorCode.QUOTE_DETAILS_MISSING: ErrorSpec(
        422, "Please say what to insure against, the cover amount and your weekly income"),
    ErrorCode.QUOTE_INPUT_MISSING: ErrorSpec(400, "Send either a voice recording or text, not both"),
    ErrorCode.WALLET_TOPUP_TOO_LARGE: ErrorSpec(422, "This top-up is larger than allowed"),
    ErrorCode.TRIGGER_SIMULATION_DISABLED: ErrorSpec(403, "Weather simulation is turned off"),
    ErrorCode.TRIGGER_UNKNOWN_AREA: ErrorSpec(422, "This district or peril is not covered"),
    ErrorCode.STT_PROVIDER_ERROR: ErrorSpec(502, "Speech recognition failed"),
    ErrorCode.TTS_PROVIDER_ERROR: ErrorSpec(502, "Voice generation failed"),
    ErrorCode.LLM_PROVIDER_ERROR: ErrorSpec(502, "The AI gateway failed"),
    ErrorCode.RISK_MODEL_ERROR: ErrorSpec(502, "Risk model failed"),
    ErrorCode.WEATHER_PROVIDER_ERROR: ErrorSpec(502, "Weather data is unavailable"),
    ErrorCode.PROVIDER_TIMEOUT: ErrorSpec(504, "An external service timed out"),
    ErrorCode.DATABASE_UNAVAILABLE: ErrorSpec(503, "The database is unavailable"),
    ErrorCode.ROUTE_NOT_FOUND: ErrorSpec(404, "This endpoint does not exist"),
    ErrorCode.METHOD_NOT_ALLOWED: ErrorSpec(405, "This method is not allowed here"),
    ErrorCode.RATE_LIMITED: ErrorSpec(429, "Too many requests. Please wait a moment and try again."),
    ErrorCode.RAKSHA_INTERNAL_ERROR: ErrorSpec(500, "Something went wrong. Please try again."),
}


class AppError(Exception):
    """Raised by services for any expected failure; mapped to HTTP by the error handlers."""

    def __init__(self, code: ErrorCode, detail: str | None = None, retry_after: int | None = None) -> None:
        super().__init__(detail or code.value)
        self.code = code
        self.detail = detail
        self.retry_after = retry_after  # seconds; sent as Retry-After

    @property
    def status(self) -> int:
        return CATALOGUE[self.code].status

    @property
    def message(self) -> str:
        return CATALOGUE[self.code].message
