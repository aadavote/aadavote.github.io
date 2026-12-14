"""Shared helpers for the monthly update pipeline: paths, JSON I/O, ids, config."""

from __future__ import annotations

import datetime as _dt
import json
import os
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlsplit

REPO_ROOT = Path(__file__).resolve().parents[2]
UPDATE_DIR = Path(__file__).resolve().parent

RE_JURISDICTION_ID = re.compile(r"^[a-z]{2}-[a-z0-9-]{1,40}$")
RE_CANDIDATE_ID = re.compile(r"^[a-z]{2}-[a-z0-9-]{1,40}-\d{4}-[a-z0-9-]+$")
RE_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# "promote" is deterministic (no model, no network) and runs first (plan-round3 3.4).
STEPS = ("promote", "dates", "candidates", "evidence", "scores", "translate")

KEY_DATE_KINDS = (
    "registration_deadline", "registration_deadline_online", "party_change_deadline",
    "mail_ballot_request_deadline", "mail_ballots_sent", "mail_ballot_return_deadline",
    "early_voting_start", "early_voting_end", "election_day", "candidate_filing_deadline",
)
CONTEST_TYPES = ("primary", "primary_runoff", "general", "general_runoff", "special", "recall")
NOTE_CODES = ("postmarked_by", "received_by", "in_person_only", "online_only", "same_day_registration_available")
CANDIDATE_STATUSES = ("incumbent_undeclared", "declared", "filed", "qualified", "withdrawn", "disqualified")
DIMENSIONS = ("bail", "diversion", "low_level", "enhancements", "juvenile", "death_penalty",
              "police_accountability", "hate_crimes")
EVIDENCE_TYPES = ("A", "B", "C", "D")


def today_utc() -> str:
    return _dt.datetime.now(_dt.timezone.utc).date().isoformat()


def read_json(path: Path, default: Any = None) -> Any:
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except FileNotFoundError:
        return default


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    os.replace(tmp, path)


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def ascii_slug(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text)
    folded = "".join(ch for ch in folded if not unicodedata.combining(ch))
    folded = folded.encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", folded).strip("-")


NAME_SUFFIXES = {"jr", "sr", "ii", "iii", "iv", "v", "esq", "phd", "md"}


def split_name(name: str) -> tuple[str, str]:
    """Return (given, surname) from a display name such as 'Jane Q. Doe Jr.'."""
    if "," in name:
        last, _, first = name.partition(",")
        if first.strip() and ascii_slug(first).replace("-", "") not in NAME_SUFFIXES:
            return first.strip().split()[0], last.strip()
    tokens = [t for t in re.split(r"\s+", name.strip()) if t]
    while len(tokens) > 1 and ascii_slug(tokens[-1]).replace("-", "") in NAME_SUFFIXES:
        tokens.pop()
    if not tokens:
        return "", ""
    if len(tokens) == 1:
        return "", tokens[0]
    return tokens[0], tokens[-1]


def candidate_id(jurisdiction_id: str, cycle: int, name: str) -> str:
    given, surname = split_name(name)
    parts = [jurisdiction_id, str(cycle), ascii_slug(surname)]
    if given:
        parts.append(ascii_slug(given))
    return "-".join(p for p in parts if p)


def contest_id(jurisdiction_id: str, cycle: int, contest_type: str, party: str | None) -> str:
    cid = f"{jurisdiction_id}-{cycle}-{contest_type}"
    if party:
        cid += "-" + ascii_slug(party)
    return cid


def hostname(url: str) -> str | None:
    try:
        parts = urlsplit(url)
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return None
    return parts.hostname.lower().rstrip(".")


def host_allowed(url: str, allowed: Iterable[str]) -> bool:
    host = hostname(url)
    if not host:
        return False
    for dom in allowed:
        d = dom.lower().split("/")[0]
        if host == d or host.endswith("." + d):
            return True
    return False


def sv_value(sv: Any) -> Any:
    if isinstance(sv, dict):
        return sv.get("v")
    return None


def next_source_id(sources: list[dict]) -> str:
    nums = [int(m.group(1)) for s in sources if (m := re.fullmatch(r"s(\d+)", str(s.get("id", ""))))]
    return f"s{(max(nums) + 1) if nums else 1}"


def add_source(sources: list[dict], url: str, title: str, publisher: str, tier: str, retrieved: str) -> str:
    """Add a source (or reuse one with the same URL) and return its id."""
    for s in sources:
        if s.get("url") == url:
            s["retrieved"] = retrieved
            return s["id"]
    sid = next_source_id(sources)
    sources.append({"id": sid, "url": url, "title": title or url, "publisher": publisher or (hostname(url) or ""),
                    "tier": tier, "retrieved": retrieved, "archived_url": None})
    return sid


@dataclass
class Paths:
    """Where the pipeline reads from and writes to."""

    data_in: Path
    i18n_in: Path
    config_in: Path
    rubric: Path
    out_root: Path | None  # None means write into the repository
    fixtures: Path | None = None

    @property
    def data_out(self) -> Path:
        return self.out_root if self.out_root else REPO_ROOT / "data"

    @property
    def i18n_out(self) -> Path:
        return (self.out_root / "i18n") if self.out_root else REPO_ROOT / "i18n"

    def read_data(self, rel: str, default: Any = None) -> Any:
        """Read a data file, preferring a version already written in this run."""
        if self.out_root:
            written = read_json(self.out_root / rel, None)
            if written is not None:
                return written
        return read_json(self.data_in / rel, default)

    def write_data(self, rel: str, obj: Any) -> str:
        """Write a data file and return its path relative to the output root (for reports)."""
        path = self.data_out / rel
        write_json(path, obj)
        return self.display(path)

    def display(self, path: Path) -> str:
        base = self.out_root if self.out_root else REPO_ROOT
        try:
            rel = Path(path).resolve().relative_to(base.resolve()).as_posix()
        except ValueError:
            return Path(path).name
        return rel

    def read_i18n(self, rel: str, default: Any = None) -> Any:
        if self.out_root:
            written = read_json(self.out_root / "i18n" / rel, None)
            if written is not None:
                return written
        return read_json(self.i18n_in / rel, default)

    def read_i18n_text(self, rel: str) -> str | None:
        for base in ([self.out_root / "i18n"] if self.out_root else []) + [self.i18n_in]:
            p = base / rel
            if p.is_file():
                return p.read_bytes().decode("utf-8").replace("\r\n", "\n")
        return None


@dataclass
class RunLog:
    """Everything the Pull Request body reports."""

    run_id: str
    dry_run: bool
    steps: list[str]
    verified_dates: list[dict] = field(default_factory=list)
    changed_dates: list[dict] = field(default_factory=list)
    manual_checks: list[dict] = field(default_factory=list)
    candidates_added: list[dict] = field(default_factory=list)
    candidates_updated: list[dict] = field(default_factory=list)
    evidence_added: list[dict] = field(default_factory=list)
    score_drafts: list[dict] = field(default_factory=list)
    translations: list[dict] = field(default_factory=list)
    officeholder_changes: list[dict] = field(default_factory=list)
    skipped: list[dict] = field(default_factory=list)
    errors: list[dict] = field(default_factory=list)
    validation: list[dict] = field(default_factory=list)
    files_written: list[str] = field(default_factory=list)


def load_update_config(path: Path | None = None) -> dict:
    defaults = {
        "model": "claude-opus-5-5",
        "translation_model": "claude-opus-5-5",
        "effort": "high",
        "translation_effort": "medium",
        "lookahead_months": 18,
        "max_jurisdictions_per_run": 12,
        "max_searches_per_jurisdiction": 8,
        "max_candidates_per_run": 40,
        "max_searches_per_candidate": 6,
        "web_search_tool_type": "web_search_20260209",
        "server_side_fallback": {"enabled": True, "beta": "server-side-fallback-2026-07-01", "fallbacks": "default"},
        "max_tokens": {"search": 32000, "extract": 16000, "score": 32000, "translate": 64000},
        "max_continuations": 5,
        "evidence_source_types": ["campaign_website", "current_office_website", "local_newspaper_questionnaire",
                                  "ballotpedia_questionnaire", "debate_record"],
        "evidence_domains": ["ballotpedia.org"],
        "evidence_domains_by_jurisdiction": {},
        "death_penalty_states": None,
        "translate_targets": ["evidence", "scores", "ui", "pages"],
        "fetch": {"timeout_seconds": 30, "max_bytes": 8000000,
                  "user_agent": "da-voter-guide-update/1.0 (automated fact check; GitHub Actions)"},
    }
    cfg = read_json(path or (REPO_ROOT / "config" / "update.json"), {}) or {}
    merged = dict(defaults)
    for key, value in cfg.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = {**merged[key], **value}
        else:
            merged[key] = value
    return merged
