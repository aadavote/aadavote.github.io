"""Orchestration for `python scripts/update/run.py` (plan section 13)."""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from . import steps
from .common import (RE_CANDIDATE_ID, REPO_ROOT, STEPS, Paths, RunLog, load_update_config, read_json, sv_value, today_utc,
                     write_text)
from .prbody import build_pr_body

MAX_PR_BODY = 60000

# Steps that need neither the model nor the network (plan-round3 3.4).
OFFLINE_STEPS = ("promote",)


class NoModel:
    """Stands in for the model client when every selected step is offline, so
    `--only promote` runs without the anthropic package or an API key."""

    def __init__(self):
        from .llm import Usage

        self.usage = Usage()


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Monthly update pipeline: drafts data changes and a Pull Request.")
    ap.add_argument("--dry-run", action="store_true", help="write only to --out-dir; never commit or open a PR")
    ap.add_argument("--fixtures", type=Path, help="replay recorded model answers and pages from this directory (offline)")
    ap.add_argument("--out-dir", type=Path, help="write results here instead of data/ and i18n/")
    ap.add_argument("--only", help=f"comma-separated steps: {','.join(STEPS)}")
    ap.add_argument("--ids", help="comma-separated jurisdiction or candidate ids")
    ap.add_argument("--open-pr", action="store_true", help="after validation, commit to a new branch and open a PR (CI)")
    ap.add_argument("--today", help=argparse.SUPPRESS)
    args = ap.parse_args(argv)
    if args.dry_run and not args.out_dir:
        ap.error("--dry-run requires --out-dir")
    if args.open_pr and (args.dry_run or args.out_dir or args.fixtures):
        ap.error("--open-pr cannot be combined with --dry-run, --out-dir or --fixtures")
    if args.only:
        bad = [s for s in args.only.split(",") if s.strip() and s.strip() not in STEPS]
        if bad:
            ap.error(f"unknown step(s): {', '.join(bad)}")
    return args


def make_paths(args: argparse.Namespace) -> Paths:
    out_root = args.out_dir.resolve() if args.out_dir else None
    if args.fixtures:
        fx = args.fixtures.resolve()
        data_in = fx / "data" if (fx / "data").is_dir() else REPO_ROOT / "data"
        i18n_in = fx / "i18n" if (fx / "i18n").is_dir() else REPO_ROOT / "i18n"
        rubric = REPO_ROOT / "data" / "rubric.json"
        if not rubric.is_file():
            rubric = fx / "data" / "rubric.json"
        return Paths(data_in=data_in, i18n_in=i18n_in, config_in=fx / "config" if (fx / "config").is_dir()
                     else REPO_ROOT / "config", rubric=rubric, out_root=out_root, fixtures=fx)
    return Paths(data_in=REPO_ROOT / "data", i18n_in=REPO_ROOT / "i18n", config_in=REPO_ROOT / "config",
                 rubric=REPO_ROOT / "data" / "rubric.json", out_root=out_root)


def _add_months(day: _dt.date, months: int) -> _dt.date:
    m = day.month - 1 + months
    return _dt.date(day.year + m // 12, m % 12 + 1, 1)


# Steps a basic-coverage jurisdiction goes through (plan-round2 4.3): only the
# date check. Candidates, evidence, scores and translation need a full guide.
BASIC_STEPS = ("dates",)


def coverage_of(elections: dict | None) -> str:
    """'full', 'basic' or 'pending' (no elections file), as on the site."""
    if not elections:
        return "pending"
    return "basic" if elections.get("coverage") == "basic" else "full"


def select_jurisdictions(paths: Paths, config: dict, today: str, ids: list[str] | None,
                         log: RunLog) -> tuple[list[str], dict, set[str]]:
    """Jurisdictions for this run, all jurisdictions by id, and the basic-coverage subset.

    Phase 1 jurisdictions and any jurisdiction with a full elections file take
    part. Basic-coverage jurisdictions take part only when their election year
    is known, and then only in the date check.
    """
    data = paths.read_data("jurisdictions.json", {}) or {}
    jurs = {j["id"]: j for j in data.get("jurisdictions", []) if isinstance(j, dict) and j.get("id")}
    horizon = _add_months(_dt.date.fromisoformat(today), int(config.get("lookahead_months", 18))).year
    eligible = []
    basic = set()
    for jid, j in jurs.items():
        if ids and not any(i == jid or (RE_CANDIDATE_ID.fullmatch(i) and i.startswith(jid + "-")) for i in ids):
            continue
        elections = paths.read_data(f"elections/{jid}.json", {}) or {}
        level = coverage_of(elections)
        phase1 = bool((j.get("priority") or {}).get("phase1"))
        if level == "pending" and not phase1:
            continue
        cycle = sv_value((elections.get("next_election") or {}).get("cycle"))
        if level == "basic":
            if not isinstance(cycle, int):
                log.skipped.append({"item": jid, "reason": "basic coverage with an unknown election year; nothing to check"})
                continue
            basic.add(jid)
        if isinstance(cycle, int) and cycle > horizon:
            continue
        rank = (j.get("priority") or {}).get("rank", 10 ** 6)
        # The nearest election year comes first, then the priority rank. Without
        # this, the per-run cap would keep dropping a low-ranked jurisdiction
        # whose election is months away in favour of higher-ranked ones that
        # vote a year later. An unknown cycle sorts last.
        eligible.append((cycle if isinstance(cycle, int) else 10 ** 6, rank, jid))
    chosen = [jid for _, _, jid in sorted(eligible)]
    cap = int(config.get("max_jurisdictions_per_run", 12))
    for jid in chosen[cap:]:
        log.skipped.append({"item": jid, "reason": "max_jurisdictions_per_run reached (later election or lower priority rank)"})
    chosen = chosen[:cap]
    return chosen, jurs, basic & set(chosen)


def steps_for(step: str, jids: list[str], basic: set[str], log: RunLog) -> list[str]:
    """The jurisdictions one step runs on: basic-coverage ones only get BASIC_STEPS."""
    if step in BASIC_STEPS:
        return list(jids)
    for jid in jids:
        if jid in basic:
            log.skipped.append({"item": jid, "reason": f"{step}: basic coverage (upgrade to a full guide first)"})
    return [jid for jid in jids if jid not in basic]


def run_validation(log: RunLog) -> bool:
    ok = True
    validator = REPO_ROOT / "scripts" / "validate_data.py"
    if validator.is_file():
        proc = subprocess.run([sys.executable, "-I", str(validator)], cwd=REPO_ROOT, capture_output=True, text=True)
        tail = (proc.stdout + proc.stderr).strip().splitlines()[-1:] or [""]
        log.validation.append({"check": "validate_data.py", "result": ("passed" if proc.returncode == 0 else "FAILED: ")
                               + ("" if proc.returncode == 0 else tail[0])})
        ok &= proc.returncode == 0
    else:
        log.validation.append({"check": "validate_data.py", "result": "not present, skipped"})
    build = REPO_ROOT / "build" / "build.mjs"
    node = shutil.which("node")
    if build.is_file() and node:
        with tempfile.TemporaryDirectory() as tmp:
            proc = subprocess.run([node, str(build), "--out", tmp], cwd=REPO_ROOT, capture_output=True, text=True)
        tail = (proc.stdout + proc.stderr).strip().splitlines()[-1:] or [""]
        log.validation.append({"check": "build", "result": "passed" if proc.returncode == 0 else f"FAILED: {tail[0]}"})
        ok &= proc.returncode == 0
    else:
        log.validation.append({"check": "build", "result": "not present, skipped"})
    return ok


def _git(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True, text=True, check=check)


def open_pull_request(run_id: str, body_path: Path) -> str:
    """Commit data/ and i18n/ changes to a new branch and open a PR with the gh CLI."""
    status = _git("status", "--porcelain", "--", "data", "i18n").stdout.strip()
    if not status:
        return "no changes"
    stamp = _dt.datetime.now(_dt.timezone.utc).strftime("%Y%m%d%H%M")
    branch = f"update/{run_id}-{stamp}"
    _git("switch", "-c", branch)
    _git("add", "--", "data", "i18n")
    _git("commit", "-m", f"Monthly data update {run_id} (automated draft)")
    _git("push", "--set-upstream", "origin", branch)
    subprocess.run(["gh", "pr", "create", "--base", "main", "--head", branch,
                    "--title", f"Monthly data update {run_id}", "--body-file", str(body_path)],
                   cwd=REPO_ROOT, check=True)
    return branch


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    config = load_update_config()
    today = args.today or today_utc()
    run_id = today[:7]
    selected = [s.strip() for s in (args.only or ",".join(STEPS)).split(",") if s.strip()]
    log = RunLog(run_id=run_id, dry_run=bool(args.dry_run), steps=selected)
    paths = make_paths(args)
    if args.out_dir:
        args.out_dir.mkdir(parents=True, exist_ok=True)

    if args.fixtures:
        from .fetcher import FixtureFetcher
        from .llm import FixtureLLM

        llm = FixtureLLM(paths.fixtures, config)
        fetcher = FixtureFetcher(paths.fixtures)
    elif all(s in OFFLINE_STEPS for s in selected):
        llm = NoModel()
        fetcher = None
    else:
        from .fetcher import Fetcher
        from .llm import AnthropicLLM

        llm = AnthropicLLM(config)
        fc = config.get("fetch", {})
        fetcher = Fetcher(timeout=fc.get("timeout_seconds", 30), max_bytes=fc.get("max_bytes", 8_000_000),
                          user_agent=fc.get("user_agent", "da-voter-guide-update/1.0"))

    ids = [i.strip() for i in (args.ids or "").split(",") if i.strip()] or None
    jids, jurs, basic = select_jurisdictions(paths, config, today, ids, log)
    candidate_filter = {i for i in ids if RE_CANDIDATE_ID.fullmatch(i)} if ids else None
    ctx = steps.Ctx(paths=paths, config=config, llm=llm, fetcher=fetcher, log=log, today=today, run_id=run_id,
                    states=paths.read_data("states.json", {}) or {}, jurisdictions=jurs)

    if "promote" in selected:
        steps.step_promote(ctx, ids)
    if "dates" in selected:
        steps.step_dates(ctx, steps_for("dates", jids, basic, log))
    if "candidates" in selected:
        steps.step_candidates(ctx, steps_for("candidates", jids, basic, log))
    if "evidence" in selected:
        steps.step_evidence(ctx, steps_for("evidence", jids, basic, log), candidate_filter or None)
    if "scores" in selected:
        steps.step_scores(ctx, steps_for("scores", jids, basic, log), candidate_filter or None)
    if "translate" in selected:
        steps.step_translate(ctx, steps_for("translate", jids, basic, log))

    notes = []
    valid = True
    if args.out_dir:
        log.validation.append({"check": "validate_data.py and build",
                               "result": "skipped: results were written to --out-dir, not data/"})
    else:
        valid = run_validation(log)
    if args.fixtures:
        notes.append("Fixture run: model answers and pages were replayed from recorded files; no network was used.")
    body = build_pr_body(log, llm.usage.as_dict(), notes)
    if len(body) > MAX_PR_BODY:
        body = body[:MAX_PR_BODY] + "\n\n(truncated; see the run summary artifact)\n"
    body_path = (args.out_dir / "pr_body.md") if args.out_dir else Path(tempfile.gettempdir()) / f"update-pr-body-{run_id}.md"
    write_text(body_path, body)
    summary_path = (args.out_dir / "run_summary.json") if args.out_dir else Path(tempfile.gettempdir()) / f"update-summary-{run_id}.json"
    write_text(summary_path, json.dumps({"run_id": run_id, "today": today, "jurisdictions": jids,
                                         "usage": llm.usage.as_dict(),
                                         "counts": {"officeholder_changes": len(log.officeholder_changes),
                                                    "verified_dates": len(log.verified_dates),
                                                    "changed_dates": len(log.changed_dates),
                                                    "manual_checks": len(log.manual_checks),
                                                    "candidates_added": len(log.candidates_added),
                                                    "evidence_added": len(log.evidence_added),
                                                    "score_drafts": len(log.score_drafts),
                                                    "errors": len(log.errors)},
                                         "files_written": sorted(set(log.files_written))}, indent=2) + "\n")
    print(f"PR body: {body_path}")
    print(f"Summary: {summary_path}")
    if not valid:
        print("Validation failed; no Pull Request opened.", file=sys.stderr)
        return 1
    if args.open_pr:
        result = open_pull_request(run_id, body_path)
        print(f"Pull Request: {result}")
    return 0
