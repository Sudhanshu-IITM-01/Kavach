"""Fail if a log file contains anything that must never be logged: tokens, PINs, phone numbers, cookies, Indian-script
text (transcripts, explanations, quotes are only ever Odia/Hindi/English content, never log fields) or audio bytes.
Run before submission: uv run python -m scripts.check_logs path/to/api.log [more logs...]
"""
import re
import sys
from dataclasses import dataclass
from pathlib import Path

RULES: dict[str, re.Pattern[str]] = {
    "jwt": re.compile(r"eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}"),
    "bearer": re.compile(r"(?i)bearer\s+[\w.-]{16,}"),
    "phone": re.compile(r"\+91\d{10}\b|\b[6-9]\d{9}\b"),
    "pin_field": re.compile(r'(?i)"pin"\s*:\s*"(?!\[REDACTED\])'),
    "cookie": re.compile(r"(?i)\b(set-)?cookie\b"),
    "indian_script": re.compile(r"[ऀ-ॿ଀-୿]"),  # Devanagari, Odia
    "transcript_field": re.compile(r'"(transcript|explanation|quote_text|text|complaint)"\s*:\s*"[^"]'),
    "audio_bytes": re.compile(r"[A-Za-z0-9+/]{200,}={0,2}|RIFF....WAVE|ftypM4A"),
}


@dataclass(frozen=True)
class Finding:
    file: str
    line: int
    rule: str


def check_lines(name: str, lines: list[str]) -> list[Finding]:
    return [Finding(name, number, rule) for number, line in enumerate(lines, 1)
            for rule, pattern in RULES.items() if pattern.search(line)]


def main(paths: list[str]) -> int:
    findings = [f for p in paths
                for f in check_lines(p, Path(p).read_text(encoding="utf-8", errors="replace").splitlines())]
    for f in findings:  # report where and which rule, never the matching text itself
        print(f"{f.file}:{f.line}: {f.rule}")
    print(f"log check: {'FAIL' if findings else 'PASS'} ({len(findings)} findings in {len(paths)} files)")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
