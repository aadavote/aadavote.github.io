"""Mark score drafts as reviewed.

Usage:
    python scripts/update/approve.py --candidates <id,...> [--data <dir>] [--date YYYY-MM-DD]

For each candidate id, data/scores/<id>.json must exist with status "draft". The file
gets status "reviewed" and reviewed = {"by": "maintainer", "date": <today>}. If the
draft replaced an earlier reviewed version (recorded by the pipeline in
drafted.replaces_reviewed), that version moves into history.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from update.common import REPO_ROOT, RE_CANDIDATE_ID, RE_DATE, read_json, today_utc, write_json  # noqa: E402


def approve_one(path: Path, date: str) -> str:
    rec = read_json(path)
    if rec is None:
        return "missing"
    status = rec.get("status")
    if status == "reviewed":
        return "already reviewed"
    if status != "draft":
        return f"unexpected status {status!r}"
    drafted = rec.get("drafted") or {}
    previous = drafted.pop("replaces_reviewed", None)
    history = list(rec.get("history") or [])
    if previous and previous not in history:
        history.append(previous)
    rec["history"] = history
    rec["drafted"] = drafted
    rec["status"] = "reviewed"
    rec["reviewed"] = {"by": "maintainer", "date": date}
    write_json(path, rec)
    return "approved"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Mark candidate score drafts as reviewed.")
    ap.add_argument("--candidates", required=True, help="comma-separated candidate ids")
    ap.add_argument("--data", type=Path, default=REPO_ROOT / "data", help=argparse.SUPPRESS)
    ap.add_argument("--date", default=None, help=argparse.SUPPRESS)
    args = ap.parse_args(argv)
    date = args.date or today_utc()
    if not RE_DATE.fullmatch(date):
        ap.error("--date must be YYYY-MM-DD")
    ids = [i.strip() for i in re.split(r"[,\s]+", args.candidates) if i.strip()]
    if not ids:
        ap.error("no candidate ids given")
    bad = [i for i in ids if not RE_CANDIDATE_ID.fullmatch(i)]
    if bad:
        print(f"invalid candidate id(s): {', '.join(bad[:5])}", file=sys.stderr)
        return 1
    failures = 0
    for cid in ids:
        result = approve_one(args.data / "scores" / f"{cid}.json", date)
        print(f"{cid}: {result}")
        if result not in ("approved", "already reviewed"):
            failures += 1
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
