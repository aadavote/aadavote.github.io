"""Pull Request body for a monthly update run.

Text that came from web pages or the model is untrusted. It is shown only inside
code spans (so Markdown, images and HTML are not rendered), with @-mentions broken,
line breaks removed and length capped. Links are printed as bare autolinks.
"""

from __future__ import annotations

import re

from .common import RunLog


def clean(value, limit: int = 300) -> str:
    s = "" if value is None else str(value)
    s = re.sub(r"[\x00-\x1f\x7f]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) > limit:
        s = s[: limit - 1] + "…"
    s = s.replace("`", "'").replace("@", "@​").replace("|", "\\|")
    return s


def code(value, limit: int = 300) -> str:
    s = clean(value, limit)
    return f"`{s}`" if s else ""


def link(url) -> str:
    u = "" if url is None else str(url).strip()
    if re.fullmatch(r"https?://[^\s<>`|\"']{1,500}", u):
        return f"<{u}>"
    return code(u, 120)


def _table(headers: list[str], rows: list[list[str]]) -> list[str]:
    out = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    out += ["| " + " | ".join(r) + " |" for r in rows]
    return out


def build_pr_body(log: RunLog, usage: dict, notes: list[str] | None = None) -> str:
    lines: list[str] = []
    mode = "dry run" if log.dry_run else "run"
    lines.append(f"## Monthly data update {clean(log.run_id)} ({mode})")
    lines.append("")
    lines.append("Automated draft from `scripts/update/run.py`. Please review every item before merging.")
    lines.append("")
    lines.append("- Web pages and model output are untrusted input. Items listed as verified passed a deterministic "
                 "re-fetch of the cited page (date string, name or quotation found on the page).")
    lines.append("- Candidate scores are written with status `draft` only. The site shows no value until a maintainer "
                 "approves them with the `approve-scores` workflow.")
    lines.append(f"- Steps: {', '.join(code(s) for s in log.steps) or 'none'}")
    lines.append("")

    lines.append("### Summary")
    lines.append("")
    summary = [
        ("Officeholder changes", len(log.officeholder_changes)),
        ("Dates newly verified", len(log.verified_dates)),
        ("Dates changed", len(log.changed_dates)),
        ("Needs manual check", len(log.manual_checks)),
        ("Candidates added", len(log.candidates_added)),
        ("Candidates updated", len(log.candidates_updated)),
        ("Evidence items added", len(log.evidence_added)),
        ("Score drafts", len(log.score_drafts)),
        ("Translations", len(log.translations)),
        ("Errors", len(log.errors)),
    ]
    lines += _table(["Item", "Count"], [[k, str(v)] for k, v in summary])
    lines.append("")

    if log.officeholder_changes:
        lines.append("### Officeholder changes")
        lines.append("")
        lines.append("The new term has started for these offices, so the winner was moved from `incumbent_elect` to "
                     "`incumbent`. Before merging, open each office's official page and confirm that the new "
                     "officeholder has taken office.")
        lines.append("")
        lines += _table(["Jurisdiction", "Office", "Previous officeholder", "New officeholder", "Term started", "Sources"],
                        [[code(c.get("jurisdiction")), clean(c.get("office"), 160), code(c.get("old")) or "none",
                          code(c.get("new")), code(c.get("since")), " ".join(link(u) for u in c.get("urls") or []) or "none"]
                         for c in log.officeholder_changes])
        lines.append("")

    if log.changed_dates:
        lines.append("### Dates changed (check these first)")
        lines.append("")
        lines += _table(["Key date", "Old", "New", "Source", "Page text"],
                        [[code(d["id"]), code(d.get("old")), code(d.get("new")), link(d.get("url")),
                          code(d.get("excerpt"), 200)] for d in log.changed_dates])
        lines.append("")

    if log.verified_dates:
        lines.append("### Dates verified on official pages")
        lines.append("")
        lines += _table(["Key date", "Date", "Source", "Page text"],
                        [[code(d["id"]), code(d.get("new")), link(d.get("url")), code(d.get("excerpt"), 200)]
                         for d in log.verified_dates])
        lines.append("")

    if log.manual_checks:
        lines.append("### Needs manual check (not written as verified)")
        lines.append("")
        lines += _table(["Item", "Proposed value", "Reason", "Source", "Page text"],
                        [[code(m.get("item")), code(m.get("value"), 120), clean(m.get("reason"), 160),
                          link(m.get("url")), code(m.get("excerpt"), 200)] for m in log.manual_checks])
        lines.append("")

    if log.candidates_added or log.candidates_updated:
        lines.append("### Candidates")
        lines.append("")
        rows = [[code(c["id"]), "added", code(c.get("detail"), 160), link(c.get("url"))] for c in log.candidates_added]
        rows += [[code(c["id"]), "updated", code(c.get("detail"), 160), link(c.get("url"))]
                 for c in log.candidates_updated]
        lines += _table(["Candidate", "Change", "Detail", "Source"], rows)
        lines.append("")

    if log.evidence_added:
        lines.append("### Evidence items")
        lines.append("")
        lines += _table(["Candidate", "Item", "Dimension", "Type", "Quote check", "Quote", "Source"],
                        [[code(e["candidate_id"]), code(e["id"]), code(e.get("dimension")), code(e.get("type")),
                          code(e.get("quote_check")), code(e.get("quote"), 200), link(e.get("url"))]
                         for e in log.evidence_added])
        lines.append("")

    if log.score_drafts:
        lines.append("### Score drafts (status: draft)")
        lines.append("")
        rows = []
        for s in log.score_drafts:
            comp = s.get("composite") or {}
            value = comp.get("value")
            rows.append([code(s["candidate_id"]), code("insufficient information" if value is None else value),
                         code(comp.get("n_dims")), code(comp.get("confidence")),
                         code(", ".join(s.get("wide_splits") or []) or "none")])
        lines += _table(["Candidate", "Composite", "Dimensions", "Confidence", "Passes differ by >1"], rows)
        lines.append("")
        lines.append("Approve after reviewing the evidence: Actions, `approve-scores`, candidate ids separated by commas.")
        lines.append("")

    if log.translations:
        lines.append("### Translations")
        lines.append("")
        lines += _table(["Language", "Kind", "Items", "Rejected"],
                        [[code(t["lang"]), code(t["kind"]), str(t.get("count", 0)), str(t.get("rejected", 0))]
                         for t in log.translations])
        lines.append("")

    if log.validation:
        lines.append("### Validation")
        lines.append("")
        lines += _table(["Check", "Result"], [[code(v["check"]), clean(v["result"], 200)] for v in log.validation])
        lines.append("")

    if log.skipped or log.errors:
        lines.append("### Skipped and errors")
        lines.append("")
        rows = [[code(s.get("item")), "skipped", clean(s.get("reason"), 200)] for s in log.skipped]
        rows += [[code(e.get("item")), "error", clean(e.get("reason"), 200)] for e in log.errors]
        lines += _table(["Item", "Kind", "Reason"], rows)
        lines.append("")

    lines.append("### API usage")
    lines.append("")
    rows = [
        ["Model calls", str(usage.get("calls", 0))],
        ["Input tokens", str(usage.get("input_tokens", 0))],
        ["Output tokens", str(usage.get("output_tokens", 0))],
        ["Cache read tokens", str(usage.get("cache_read_input_tokens", 0))],
        ["Web searches", str(usage.get("web_search_requests", 0))],
        ["Refusals", str(usage.get("refusals", 0))],
        ["Fallbacks to another model", str(usage.get("fallbacks", 0))],
        ["Models that served requests", code(", ".join(f"{k} x{v}" for k, v in (usage.get("models") or {}).items()))],
    ]
    for step, b in sorted((usage.get("by_step") or {}).items()):
        rows.append([f"Step {clean(step)}", f"{b.get('calls', 0)} calls, {b.get('input_tokens', 0)} in, "
                                             f"{b.get('output_tokens', 0)} out, {b.get('web_search_requests', 0)} searches"])
    lines += _table(["Measure", "Value"], rows)
    lines.append("")
    for note in notes or []:
        lines.append(f"- {clean(note, 400)}")
    if log.files_written:
        lines.append("")
        lines.append("<details><summary>Files written</summary>")
        lines.append("")
        lines += [f"- {code(f, 200)}" for f in sorted(set(log.files_written))]
        lines.append("")
        lines.append("</details>")
    lines.append("")
    return "\n".join(lines)
