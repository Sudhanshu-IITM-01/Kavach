"""Run every Phase 1 probe and print a summary. Usage: uv run python run_all.py"""
import sys

import probe_adaption
import probe_firebase
import probe_gnani_stt
import probe_gnani_tts
import probe_prune
import probe_weather
from common import MissingEnvError

PROBES = [("weather", probe_weather), ("prune", probe_prune), ("gnani_stt", probe_gnani_stt),
          ("gnani_tts", probe_gnani_tts), ("adaption", probe_adaption), ("firebase", probe_firebase)]


def main() -> int:
    results = {}
    for name, module in PROBES:
        print(f"\n--- {name} ---")
        try:
            results[name] = module.main()
        except MissingEnvError as exc:
            print(f"[SKIP] {name}: {exc}")
            results[name] = None
    print("\n=== SUMMARY ===")
    for name, ok in results.items():
        print(f"{name:10} {'PASS' if ok else 'SKIP' if ok is None else 'FAIL'}")
    return 0 if all(results.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
