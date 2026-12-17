"""Turn a Firebase phone-auth ID token into a verified phone number. The phone never comes from the client body."""
import re

from app.clients.firebase_client import FirebaseClient, VerifiedPhone
from app.core.errors import AppError, ErrorCode

_E164 = re.compile(r"^\+[1-9]\d{7,14}$")


class PhoneVerificationService:
    def __init__(self, client: FirebaseClient) -> None:
        self._client = client

    def verify(self, id_token: str) -> VerifiedPhone:
        verified = self._client.verify_id_token(id_token)
        if not _E164.match(verified.phone):
            raise AppError(ErrorCode.AUTH_PHONE_NOT_VERIFIED, "phone is not E.164")
        return verified
