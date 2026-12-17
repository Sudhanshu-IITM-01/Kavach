from enum import StrEnum


class MemberRole(StrEnum):
    ELDER = "elder"
    EARNER = "earner"


class Verdict(StrEnum):
    SCAM = "scam"
    SUSPICIOUS = "suspicious"
    SAFE = "safe"


class ReportStatus(StrEnum):
    DRAFT = "draft"
    FILED = "filed"


class PolicyType(StrEnum):
    WEATHER = "weather"
    SCAM_LOSS = "scam_loss"


class PolicyStatus(StrEnum):
    QUOTED = "quoted"
    ACTIVE = "active"
    PAID = "paid"
    EXPIRED = "expired"
    REFUSED = "refused"


class TriggerSource(StrEnum):
    OPEN_METEO = "open_meteo"  # earlier forecast provider: kept so its recorded events still load
    WEATHERAPI = "weatherapi"
    SIMULATED = "simulated"


class WalletTxType(StrEnum):
    PREMIUM = "premium"
    PAYOUT = "payout"
    TOPUP = "topup"


class RefusalReason(StrEnum):
    REGION_NOT_SERVED = "REGION_NOT_SERVED"
    PERIL_NOT_COVERED = "PERIL_NOT_COVERED"
    DUPLICATE_ACTIVE_POLICY = "DUPLICATE_ACTIVE_POLICY"
    OVER_INSURED = "OVER_INSURED"
    UNAFFORDABLE = "UNAFFORDABLE"
    EVENT_IMMINENT = "EVENT_IMMINENT"
