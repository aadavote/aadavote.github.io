"""Deterministic parts of score drafting: evidence thresholds, combining two passes,
confidence (plan 8.4) and the composite index (plan 8.1 and 8.3).

The model proposes a score per dimension; this module decides whether a dimension may
be scored at all, combines the two independent passes, and computes everything else.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any

from .common import REPO_ROOT, hostname

# Shared with the site templates (src/templates/parts.mjs): one definition of the
# rubric dimensions that do not apply to an office, keyed by case_scope.
CASE_SCOPE_FILE = REPO_ROOT / "src" / "case-scope.json"
NA_DEATH_PENALTY_STATE = "Not applicable: the death penalty is not legal in this state."
NA_SCOPE = "Not applicable: this office prosecutes misdemeanors only."


def load_case_scope() -> dict:
    with open(CASE_SCOPE_FILE, "r", encoding="utf-8") as fh:
        return json.load(fh)


def case_scope_of(jurisdiction: dict | None) -> str:
    """The jurisdiction's case_scope, or the default when the field is absent."""
    table = load_case_scope()
    return (jurisdiction or {}).get("case_scope") or table["default"]


def scope_not_applicable(jurisdiction: dict | None) -> set[str]:
    """Rubric dimensions that do not apply to this office because of its case scope."""
    table = load_case_scope()
    return set(table["not_applicable"].get(case_scope_of(jurisdiction), []))


def scoring_evidence(items: list[dict]) -> list[dict]:
    """Evidence usable for scoring: quote check passed and type A, B or C."""
    return [it for it in items if it.get("quote_check") == "passed" and it.get("type") in ("A", "B", "C")]


def dimension_gate(items: list[dict], dimension: str) -> dict:
    """Plan 8.3 rule 2: one A/B item, or two C items from different sources."""
    dim_items = [it for it in items if it.get("dimension") == dimension]
    ab = [it for it in dim_items if it.get("type") in ("A", "B")]
    c_hosts = {hostname(it.get("url", "")) or it.get("url", "") for it in dim_items if it.get("type") == "C"}
    eligible = bool(ab) or len(c_hosts) >= 2
    return {"eligible": eligible, "has_ab": bool(ab), "ids": [it["id"] for it in dim_items]}


def evidence_hash(items: list[dict], rubric_version: int) -> str:
    rows = sorted((it.get("id"), it.get("dimension"), it.get("type"), it.get("quote"), it.get("summary_en"))
                  for it in items)
    blob = json.dumps({"rubric_version": rubric_version, "items": rows}, ensure_ascii=False, sort_keys=True)
    return hashlib.sha1(blob.encode("utf-8")).hexdigest()[:16]


def _round_toward_middle(value: float, middle: float = 3.0) -> int:
    lo, hi = int(value // 1), int(value // 1) + 1
    if value == lo:
        return lo
    if abs(value - lo) < abs(hi - value):
        return lo
    if abs(value - lo) > abs(hi - value):
        return hi
    return lo if abs(lo - middle) < abs(hi - middle) else hi


def _pass_map(pass_data: Any) -> dict:
    out = {}
    for d in (pass_data or {}).get("dimensions", []) or []:
        code = d.get("code")
        score = d.get("score")
        if isinstance(score, bool) or not (isinstance(score, int) and 1 <= score <= 5):
            score = None
        out[code] = {"score": score, "evidence_ids": [str(x) for x in d.get("evidence_ids") or []],
                     "conflict": bool(d.get("conflict")), "rationale_en": str(d.get("rationale_en") or "").strip()}
    return out


def combine_passes(pass1: Any, pass2: Any, rubric: dict, items: list[dict], not_applicable) -> dict:
    """Return the `dimensions` object of a score file plus per-dimension diagnostics.

    not_applicable is a set of dimension codes, or a dict from code to the
    rationale to record. Those dimensions get no score and stay out of the composite.
    """
    p1, p2 = _pass_map(pass1), _pass_map(pass2)
    valid_ids = {it["id"]: it for it in items}
    reasons = not_applicable if isinstance(not_applicable, dict) else {}
    dims: dict = {}
    diag: dict = {}
    for dim in rubric["dimensions"]:
        code = dim["code"]
        if code in not_applicable:
            dims[code] = {"score": None, "na": True, "confidence": None, "evidence_ids": [],
                          "rationale_en": reasons.get(code) or NA_DEATH_PENALTY_STATE}
            diag[code] = {"group": dim["group"], "scored": False, "diff": None, "has_ab": False, "conflict": False}
            continue
        gate = dimension_gate(items, code)
        a, b = p1.get(code, {}), p2.get(code, {})
        s1, s2 = a.get("score"), b.get("score")
        cited = [i for i in dict.fromkeys(a.get("evidence_ids", []) + b.get("evidence_ids", []))
                 if i in valid_ids and valid_ids[i].get("dimension") == code]
        conflict = bool(a.get("conflict") or b.get("conflict"))
        diff = abs(s1 - s2) if (s1 is not None and s2 is not None) else None
        if not gate["eligible"] or (s1 is None and s2 is None):
            dims[code] = {"score": None, "confidence": None, "evidence_ids": gate["ids"] if gate["eligible"] else [],
                          "rationale_en": "Not enough evidence under the evidence rules." if not gate["eligible"]
                          else (a.get("rationale_en") or "No score proposed from the available evidence.")}
            diag[code] = {"group": dim["group"], "scored": False, "diff": diff, "has_ab": gate["has_ab"],
                          "conflict": conflict, "split": False}
            continue
        if s1 is not None and s2 is not None:
            score = _round_toward_middle((s1 + s2) / 2)
        else:
            score = s1 if s1 is not None else s2
        split = (s1 is None) != (s2 is None)
        if split or (diff is not None and diff > 1):
            confidence = "low"
        elif gate["has_ab"] and not conflict:
            confidence = "high"
        else:
            confidence = "medium"
        rationale = a.get("rationale_en") or b.get("rationale_en") or ""
        dims[code] = {"score": score, "confidence": confidence, "evidence_ids": cited or gate["ids"],
                      "rationale_en": rationale}
        diag[code] = {"group": dim["group"], "scored": True, "diff": diff, "has_ab": gate["has_ab"],
                      "conflict": conflict, "split": split, "passes": [s1, s2]}
    return {"dimensions": dims, "diagnostics": diag}


def composite(dims: dict, rubric: dict, diag: dict) -> dict:
    """Plan 8.1 and 8.3 rule 3, with confidence per plan 8.4."""
    codes = [d["code"] for d in rubric["dimensions"] if d["group"] == "composite"]
    scores = [dims[c]["score"] for c in codes if c in dims and dims[c].get("score") is not None]
    n = len(scores)
    if n < 3:
        return {"value": None, "min": None, "max": None, "n_dims": n, "confidence": None}
    value = round(sum(scores) / n + 1e-9, 1)
    any_wide_split = any((d.get("diff") is not None and d["diff"] > 1) or d.get("split") for d in diag.values())
    ab_dims = [c for c in codes if diag.get(c, {}).get("scored") and diag[c].get("has_ab")]
    conflicts = any(diag.get(c, {}).get("conflict") for c in codes if diag.get(c, {}).get("scored"))
    if n == 3 or any_wide_split:
        confidence = "low"
    elif len(ab_dims) >= 4 and not conflicts:
        confidence = "high"
    else:
        confidence = "medium"
    return {"value": value, "min": min(scores), "max": max(scores), "n_dims": n, "confidence": confidence}


def history_entry(record: dict) -> dict:
    reviewed = record.get("reviewed") or {}
    return {"date": reviewed.get("date"), "composite": record.get("composite"),
            "rubric_version": record.get("rubric_version")}


def build_draft(*, candidate_id: str, rubric: dict, combined: dict, summary_en: str, date: str, model: str,
                run_id: str, ev_hash: str, previous: dict | None) -> dict:
    """Assemble a score record. Status is always 'draft'."""
    comp = composite(combined["dimensions"], rubric, combined["diagnostics"])
    drafted = {"date": date, "model": model, "run_id": run_id, "evidence_hash": ev_hash}
    history = list((previous or {}).get("history") or [])
    if previous and previous.get("status") == "reviewed":
        drafted["replaces_reviewed"] = history_entry(previous)
    elif previous and (previous.get("drafted") or {}).get("replaces_reviewed"):
        drafted["replaces_reviewed"] = previous["drafted"]["replaces_reviewed"]
    return {
        "schema_version": 1,
        "candidate_id": candidate_id,
        "rubric_version": rubric.get("rubric_version", 1),
        "status": "draft",
        "drafted": drafted,
        "reviewed": None,
        "dimensions": combined["dimensions"],
        "composite": comp,
        "summary": {"en": summary_en},
        "history": history,
    }
