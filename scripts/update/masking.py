"""Replace candidate names and party labels with neutral labels before scoring.

The scoring call sees only verified evidence items, with names and parties masked,
so the model cannot draw on what it may already associate with a person or party.
"""

from __future__ import annotations

import re

from .common import split_name

TARGET_LABEL = "Candidate X"
PARTY_LABEL = "[party]"

# Long party words are masked case-insensitively; short codes only in capitals.
_PARTY_WORDS = [
    "Democratic-Farmer-Labor", "Democratic Party", "Republican Party", "Democratic", "Democrats", "Democrat",
    "Republicans", "Republican", "Working Families Party", "Working Families", "Green Party", "Libertarian Party",
    "Libertarians", "Libertarian", "Conservative Party", "Independence Party", "Progressive Party", "Socialist",
]
_PARTY_CODES = ["DFL", "DEM", "REP", "GOP", "WFP", "LBT", "LIB", "GRN", "CON", "IND", "NPP"]


def _name_patterns(name: str) -> list[tuple[re.Pattern, bool]]:
    """Return (pattern, is_full_name) pairs for a person's name."""
    pats: list[tuple[re.Pattern, bool]] = []
    name = re.sub(r"\s+", " ", name.strip())
    if not name:
        return pats
    pats.append((re.compile(rf"(?<!\w){re.escape(name)}(?!\w)", re.I), True))
    given, surname = split_name(name)
    if given and surname:
        pats.append((re.compile(rf"(?<!\w){re.escape(surname)},\s*{re.escape(given)}(?!\w)", re.I), True))
    tokens = {t.strip(".,") for t in name.split(" ")}
    for tok in sorted(tokens, key=len, reverse=True):
        if len(tok) < 2 or (len(tok) == 2 and tok.endswith(".")):
            continue
        # Single name parts are matched case-sensitively (as written and in capitals)
        # so common words are not masked by accident.
        pats.append((re.compile(rf"(?<!\w)(?:{re.escape(tok)}|{re.escape(tok.upper())})(?!\w)"), False))
    return pats


def mask_text(text: str, target_name: str, other_names: list[str] | None = None,
              party_codes: list[str] | None = None) -> str:
    if not text:
        return text
    out = text
    labels = [(target_name, TARGET_LABEL)] + [(n, f"Other candidate {i + 1}") for i, n in enumerate(other_names or [])]
    # Full names first for every person, then single name parts.
    for full_pass in (True, False):
        for name, label in labels:
            for pat, is_full in _name_patterns(name):
                if is_full == full_pass:
                    out = pat.sub(label, out)
    for word in _PARTY_WORDS:
        out = re.sub(rf"(?<!\w){re.escape(word)}(?!\w)", PARTY_LABEL, out, flags=re.I)
    for code in set(_PARTY_CODES + [c for c in (party_codes or []) if c]):
        out = re.sub(rf"(?<![\w-]){re.escape(code)}(?![\w-])", PARTY_LABEL, out)
    out = re.sub(r"\(\s*[DRI]\s*\)|\b[DR]-[A-Z][a-z]+\b", PARTY_LABEL, out)
    return out


def unmask_summary(text: str) -> str:
    """Turn the neutral label back into generic wording for display."""
    text = re.sub(rf"(^|[.!?]\s+){re.escape(TARGET_LABEL)}", lambda m: m.group(1) + "The candidate", text)
    text = text.replace(TARGET_LABEL + "'s", "the candidate's").replace(TARGET_LABEL, "the candidate")
    return re.sub(r"Other candidate \d+", "another candidate", text)
