from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Language = Literal["hi", "en"]


class FamilyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    district: str = Field(min_length=1, max_length=80)
    preferred_language: Language


class FamilyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    district: str
    preferred_language: str
    safety_score: float
    created_at: datetime


class FamilyWithWalletOut(FamilyOut):
    wallet_balance: float
