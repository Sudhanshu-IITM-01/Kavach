from pydantic import BaseModel, ConfigDict, Field

from app.schemas.family import FamilyCreate, FamilyOut

E164 = r"^\+[1-9]\d{7,14}$"


class RegisterRequest(BaseModel):
    firebase_id_token: str = Field(min_length=1)
    name: str = Field(min_length=1, max_length=120)
    pin: str = Field(min_length=1, max_length=32)
    family: FamilyCreate


class LoginRequest(BaseModel):
    phone: str = Field(pattern=E164)
    pin: str = Field(min_length=1, max_length=32)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: str
    phone_verified: bool
    family_id: int | None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MeResponse(BaseModel):
    user: UserOut
    family: FamilyOut | None
