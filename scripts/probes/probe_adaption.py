"""Probe Adaption: list datasets (auth check) and price a tiny Invent-a-Dataset job (estimate only)."""
import sys

import httpx

from common import env, report, timed, timeout


def _client() -> httpx.Client:
    return httpx.Client(base_url=env("ADAPTION_BASE_URL"), timeout=timeout(),
                        headers={"Authorization": f"Bearer {env('ADAPTION_API_KEY')}"})


def probe_auth(client: httpx.Client) -> bool:
    with timed() as t:
        resp = client.get("/datasets")
    if resp.status_code != 200:
        return report("adaption:auth", False, t["ms"], f"HTTP {resp.status_code}: {resp.text[:300]}")
    count = len(resp.json().get("datasets", []))
    return report("adaption:auth", True, t["ms"], f"datasets visible={count}")


def probe_invent_estimate(client: httpx.Client) -> bool:
    payload = {
        "name": "raksha-probe-scam-calls",
        "rows": 5,
        "estimate": True,
        "dataset_prompt": ("Transcripts of phone calls received by elderly people in India, in Hindi and "
                           "English, each labelled as scam (digital arrest, fake KYC, courier, lottery) "
                           "or genuine (bank, delivery)."),
    }
    with timed() as t:
        resp = client.post("/datasets/invent", json=payload)
    if resp.status_code not in (200, 201):
        return report("adaption:invent_estimate", False, t["ms"], f"HTTP {resp.status_code}: {resp.text[:300]}")
    body = resp.json()
    detail = (f"estimated_credits={body.get('estimated_credits')} "
              f"available_credits={body.get('available_credits')} domains={body.get('domains')}")
    return report("adaption:invent_estimate", True, t["ms"], detail)


def main() -> bool:
    try:
        with _client() as client:
            return all([probe_auth(client), probe_invent_estimate(client)])
    except httpx.HTTPError as exc:
        return report("adaption", False, None, f"network error: {exc}")


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
