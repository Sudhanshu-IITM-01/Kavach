from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PolicyStatus, PolicyType, TriggerSource, WalletTxType


class PolicyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_id: int
    type: PolicyType
    peril: str
    district: str
    coverage_amount: float
    weekly_premium: float
    discount_pct: float
    weekly_income: float
    trigger_threshold: dict
    status: PolicyStatus
    refusal_reason: str | None
    quote_text: str
    audio_file: str | None = Field(validation_alias="tts_audio_path")
    activated_at: datetime | None
    expires_at: datetime | None
    created_at: datetime


class PayoutOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    policy_id: int
    trigger_event_id: int
    amount: float
    audio_file: str | None = Field(validation_alias="tts_audio_path")
    created_at: datetime


class WalletTxOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: WalletTxType
    amount: float
    reference_id: int | None
    created_at: datetime


class TopupIn(BaseModel):
    amount: int = Field(gt=0)


class BalanceOut(BaseModel):
    family_id: int
    balance: float


class SimulateIn(BaseModel):
    district: str = Field(min_length=1, max_length=80)
    peril: str = Field(min_length=1, max_length=40)
    value: float | None = Field(default=None, ge=0)


class TriggerResultOut(BaseModel):
    district: str
    peril: str
    source: TriggerSource
    value: float | None
    threshold: float
    unit: str
    met: bool
    event_id: int | None
    payouts: list[PayoutOut]


class EvaluateOut(BaseModel):
    results: list[TriggerResultOut]
