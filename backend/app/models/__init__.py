"""Import every model so Base.metadata knows all tables (used by Alembic)."""
from app.models.base import Base
from app.models.call_analysis import CallAnalysis
from app.models.family import Family
from app.models.member import Member
from app.models.payout import Payout
from app.models.policy import Policy
from app.models.refresh_token import RefreshToken
from app.models.scam_report import ScamReport
from app.models.trigger_event import TriggerEvent
from app.models.user import User
from app.models.wallet_transaction import WalletTransaction

__all__ = ["Base", "CallAnalysis", "Family", "Member", "Payout", "Policy", "RefreshToken",
           "ScamReport", "TriggerEvent", "User", "WalletTransaction"]
