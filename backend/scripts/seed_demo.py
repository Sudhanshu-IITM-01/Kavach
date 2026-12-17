"""Seed one demo family with two members and a demo login user. Idempotent.

The demo user's phone and PIN come from SEED_DEMO_PHONE and SEED_DEMO_PIN, and the starting simulated wallet
balance from SEED_DEMO_WALLET_BALANCE, in .env (seed script only).

Run: uv run python -m scripts.seed_demo
"""
from decimal import Decimal

import bcrypt
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, load_settings
from app.core.database import build_engine, build_session_factory
from app.core.logging import configure_logging, get_logger
from app.models import Family, Member, User, WalletTransaction
from app.models.enums import MemberRole, WalletTxType

DEMO_FAMILY = {"name": "Behera family", "district": "Puri", "preferred_language": "or"}
DEMO_MEMBERS = [
    {"name": "Sabitri Behera", "role": MemberRole.ELDER, "occupation": "homemaker"},
    {"name": "Ramesh Behera", "role": MemberRole.EARNER, "occupation": "fisherman"},
]


DEMO_USER_NAME = "Ramesh Behera"
DEMO_FIREBASE_UID = "seed-demo-user"


class SeedSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=True)

    SEED_DEMO_PHONE: str = Field(pattern=r"^\+[1-9]\d{7,14}$")
    SEED_DEMO_PIN: str = Field(pattern=r"^\d+$")
    SEED_DEMO_WALLET_BALANCE: int = Field(gt=0)


def seed(session: Session, settings: Settings, seed_settings: SeedSettings) -> Family:
    family = session.scalar(select(Family).where(Family.name == DEMO_FAMILY["name"]))
    if family is None:
        family = Family(**DEMO_FAMILY)
        session.add(family)
        session.flush()
        session.add_all(Member(family_id=family.id, **m) for m in DEMO_MEMBERS)
    if session.scalar(select(User).where(User.phone == seed_settings.SEED_DEMO_PHONE)) is None:
        pin_hash = bcrypt.hashpw(seed_settings.SEED_DEMO_PIN.encode(), bcrypt.gensalt(rounds=settings.BCRYPT_ROUNDS))
        session.add(User(phone=seed_settings.SEED_DEMO_PHONE, name=DEMO_USER_NAME, pin_hash=pin_hash.decode(),
                         phone_verified=True, firebase_uid=DEMO_FIREBASE_UID, failed_pin_attempts=0,
                         family_id=family.id))
    has_topup = session.scalar(select(WalletTransaction.id).where(
        WalletTransaction.family_id == family.id, WalletTransaction.type == WalletTxType.TOPUP).limit(1))
    if has_topup is None:  # simulated starting money, once, so the demo can pay a premium
        session.add(WalletTransaction(family_id=family.id, type=WalletTxType.TOPUP,
                                      amount=Decimal(seed_settings.SEED_DEMO_WALLET_BALANCE)))
    session.commit()
    return family


def main() -> None:
    settings = load_settings()
    configure_logging(settings.LOG_LEVEL)
    session = build_session_factory(build_engine(settings.DATABASE_URL))()
    try:
        family = seed(session, settings, SeedSettings())  # type: ignore[call-arg]
        get_logger("seed").info("seeded", family_id=family.id)
    finally:
        session.close()


if __name__ == "__main__":
    main()
