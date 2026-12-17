from sqlalchemy import inspect, select

from app.models import Family, Member, User
from app.repositories.wallet_repository import WalletRepository
from scripts.seed_demo import SeedSettings, seed

TABLES = {"users", "refresh_tokens", "families", "members", "call_analyses", "scam_reports",
          "policies", "trigger_events", "payouts", "wallet_transactions"}


def test_migration_created_all_tables(app):
    assert TABLES <= set(inspect(app.state.engine).get_table_names())


def test_seed_is_idempotent(db_session, settings):
    seed_settings = SeedSettings(_env_file=".env.test")  # type: ignore[call-arg]
    first = seed(db_session, settings, seed_settings)
    second = seed(db_session, settings, seed_settings)
    assert first.id == second.id
    count = len(db_session.scalars(select(Member).where(Member.family_id == first.id)).all())
    assert count == 2
    assert db_session.scalar(select(Family).where(Family.id == first.id)).district == "Puri"
    users = db_session.scalars(select(User).where(User.phone == seed_settings.SEED_DEMO_PHONE)).all()
    assert len(users) == 1 and users[0].family_id == first.id
    assert WalletRepository(db_session).balance(first.id) == seed_settings.SEED_DEMO_WALLET_BALANCE  # topped up once


def test_seeded_user_can_log_in(auth_client, db_session, settings):
    seed_settings = SeedSettings(_env_file=".env.test")  # type: ignore[call-arg]
    seed(db_session, settings, seed_settings)
    response = auth_client.post("/api/v1/auth/login",
                                json={"phone": seed_settings.SEED_DEMO_PHONE, "pin": seed_settings.SEED_DEMO_PIN})
    assert response.status_code == 200
