from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import MemberRole


class MemberCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: MemberRole
    phone: str | None = Field(default=None, pattern=r"^\+[1-9]\d{7,14}$")
    occupation: str | None = Field(default=None, max_length=80)


class MemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    family_id: int
    name: str
    role: MemberRole
    phone: str | None
    occupation: str | None
    created_at: datetime
