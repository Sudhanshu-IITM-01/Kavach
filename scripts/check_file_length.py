"""Fail if any tracked source file exceeds MAX_LINES lines. Run: python3 scripts/check_file_length.py"""
import subprocess
import sys

MAX_LINES = 400
SOURCE_SUFFIXES = (".py", ".ts", ".tsx", ".js", ".mjs", ".css")
EXCLUDED_PREFIXES = ("backend/alembic/versions/",)


def main() -> int:
    files = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard"],
                           capture_output=True, text=True, check=True).stdout.split()
    too_long = []
    for path in files:
        if not path.endswith(SOURCE_SUFFIXES) or path.startswith(EXCLUDED_PREFIXES):
            continue
        with open(path, encoding="utf-8") as handle:
            count = sum(1 for _ in handle)
        if count > MAX_LINES:
            too_long.append((path, count))
    for path, count in too_long:
        print(f"TOO LONG: {path} has {count} lines (max {MAX_LINES})")
    print("file length check:", "FAIL" if too_long else "PASS")
    return 1 if too_long else 0


if __name__ == "__main__":
    sys.exit(main())
