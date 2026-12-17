"""Probe Firebase Admin: load the service account and list one user (proves project access)."""
import sys
from pathlib import Path

import firebase_admin
from firebase_admin import auth, credentials

from common import env, report, timed


def main() -> bool:
    sa_path = Path(__file__).parent / env("FIREBASE_SERVICE_ACCOUNT_PATH")
    if not sa_path.exists():
        return report("firebase", False, None, f"service account file not found: {sa_path}")
    with timed() as t:
        try:
            app = firebase_admin.initialize_app(credentials.Certificate(str(sa_path)),
                                                {"projectId": env("FIREBASE_PROJECT_ID")})
            page = auth.list_users(max_results=1, app=app)
        except Exception as exc:  # probe only: surface any admin SDK failure
            return report("firebase", False, None, f"{type(exc).__name__}: {exc}")
    return report("firebase", True, t["ms"], f"admin access OK, sample users={len(page.users)}")


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
