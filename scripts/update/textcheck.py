"""Deterministic checks on fetched pages: text extraction, date strings, quotes, names.

Nothing here executes or follows page content. Pages are reduced to plain text and
searched for exact strings.
"""

from __future__ import annotations

import datetime as _dt
import html
import re
import unicodedata
import zlib
from html.parser import HTMLParser

_SKIP_TAGS = {"script", "style", "noscript", "template", "svg", "head", "iframe", "object"}
_BLOCK_TAGS = {
    "p", "div", "br", "li", "ul", "ol", "tr", "td", "th", "table", "section", "article", "header",
    "footer", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd", "dl", "blockquote", "pre", "hr", "main",
    "nav", "aside", "caption", "figcaption", "option", "label", "address",
}


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in _SKIP_TAGS:
            self.skip_depth += 1
        elif tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        if tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in _SKIP_TAGS:
            self.skip_depth = max(0, self.skip_depth - 1)
        elif tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.skip_depth:
            self.parts.append(data)


def html_to_text(markup: str) -> str:
    parser = _TextExtractor()
    try:
        parser.feed(markup)
        parser.close()
    except Exception:  # malformed markup: fall back to tag stripping
        return html.unescape(re.sub(r"<[^>]+>", " ", markup))
    return "".join(parser.parts)


_PDF_STREAM = re.compile(rb"stream\r?\n(.*?)\r?\nendstream", re.S)
_PDF_STRING = re.compile(rb"\((?:\\.|[^\\)])*\)")


def _pdf_unescape(raw: bytes) -> str:
    out = bytearray()
    i = 0
    body = raw[1:-1]
    while i < len(body):
        c = body[i]
        if c == 0x5C and i + 1 < len(body):  # backslash
            n = body[i + 1]
            mapping = {ord("n"): 10, ord("r"): 13, ord("t"): 9, ord("b"): 8, ord("f"): 12}
            if n in mapping:
                out.append(mapping[n]); i += 2; continue
            if 0x30 <= n <= 0x37:
                j = i + 1; digits = b""
                while j < len(body) and len(digits) < 3 and 0x30 <= body[j] <= 0x37:
                    digits += bytes([body[j]]); j += 1
                out.append(int(digits, 8) & 0xFF); i = j; continue
            out.append(n); i += 2; continue
        out.append(c); i += 1
    return out.decode("latin-1")


def pdf_to_text(data: bytes) -> str:
    """Best-effort text from simple PDFs (FlateDecode streams with literal strings).

    PDFs with custom font encodings produce little or no text; the date or quote
    check then fails and the item is listed for manual review, which is the safe outcome.
    """
    chunks: list[str] = []
    for m in _PDF_STREAM.finditer(data):
        raw = m.group(1)
        try:
            content = zlib.decompress(raw)
        except zlib.error:
            content = raw
        if b"Tj" not in content and b"TJ" not in content:
            continue
        for line in re.split(rb"(?<=T[jJ])|ET", content):
            strings = [_pdf_unescape(s) for s in _PDF_STRING.findall(line)]
            if strings:
                chunks.append("".join(strings))
    return "\n".join(chunks)


def page_text(body: bytes, content_type: str) -> str:
    ct = (content_type or "").lower()
    if "pdf" in ct or body[:5] == b"%PDF-":
        return pdf_to_text(body)
    charset = "utf-8"
    m = re.search(r"charset=([\w-]+)", ct)
    if m:
        charset = m.group(1)
    try:
        decoded = body.decode(charset, errors="replace")
    except LookupError:
        decoded = body.decode("utf-8", errors="replace")
    if "html" in ct or re.search(r"<(html|body|div|p)\b", decoded[:5000], re.I):
        return html_to_text(decoded)
    return decoded


_QUOTE_MAP = {
    "‘": "'", "’": "'", "‚": "'", "‛": "'", "′": "'", "`": "'", "´": "'",
    "“": '"', "”": '"', "„": '"', "‟": '"', "″": '"', "«": '"', "»": '"',
    "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": "-", "―": "-", "−": "-",
    "…": "...", " ": " ", " ": " ", " ": " ", "​": "", "­": "", "﻿": "",
}
_QUOTE_TABLE = str.maketrans(_QUOTE_MAP)


def normalize_text(text: str) -> str:
    """Normalise Unicode form, quotation marks, dashes and whitespace. Case is kept."""
    text = unicodedata.normalize("NFKC", text)
    text = text.translate(_QUOTE_TABLE)
    return re.sub(r"\s+", " ", text).strip()


def strip_outer_quotes(quote: str) -> str:
    q = quote.strip()
    while len(q) >= 2 and q[0] in "\"'" and q[-1] in "\"'":
        q = q[1:-1].strip()
    return q


def word_count(text: str) -> int:
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def quote_check(quote: str, page: str, max_words: int = 25) -> str:
    """Return 'passed' if the quote appears verbatim (after normalisation) on the page."""
    q = strip_outer_quotes(normalize_text(quote))
    if not q or word_count(q) > max_words:
        return "failed"
    return "passed" if q in normalize_text(page) else "failed"


_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september",
           "october", "november", "december"]
_MONTH_ABBR = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sept?", "oct", "nov", "dec"]
_WEEKDAYS = r"(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\.?,?\s*"


def date_patterns(iso_date: str) -> list[re.Pattern]:
    """Regular expressions matching common written forms of a date (year required)."""
    d = _dt.date.fromisoformat(iso_date)
    month = rf"(?:{_MONTHS[d.month - 1]}|{_MONTH_ABBR[d.month - 1]}\.?)"
    day = rf"0?{d.day}(?:st|nd|rd|th)?"
    year = str(d.year)
    yy = f"{d.year % 100:02d}"
    mm = rf"0?{d.month}"
    dd = rf"0?{d.day}"
    nd = r"(?<![\d/.-])"
    na = r"(?![\d])"
    return [re.compile(p, re.I) for p in (
        rf"\b(?:{_WEEKDAYS})?{month}\s+{day}\s*,?\s*{year}{na}",          # November 2, 2027 / Nov. 2nd 2027
        rf"{nd}{day}\s+(?:of\s+)?{month}\s*,?\s*{year}{na}",              # 2 November 2027
        rf"{nd}{mm}/{dd}/(?:{year}|{yy}){na}",                             # 11/2/2027, 11/02/27
        rf"{nd}{mm}-{dd}-{year}{na}",                                      # 11-02-2027
        rf"{nd}{mm}\.{dd}\.{year}{na}",                                    # 11.02.2027
        rf"{nd}{year}-{d.month:02d}-{d.day:02d}{na}",                      # 2027-11-02
        rf"{nd}{year}/{mm}/{dd}{na}",                                      # 2027/11/02
    )]


def date_appears(iso_date: str, page: str) -> bool:
    if not iso_date or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", iso_date):
        return False
    try:
        pats = date_patterns(iso_date)
    except ValueError:
        return False
    text = normalize_text(page)
    return any(p.search(text) for p in pats)


def name_appears(name: str, page: str) -> bool:
    """True if the full name, or 'Surname, Given', appears on the page (case-insensitive)."""
    from .common import split_name  # local import keeps this module dependency-light

    text = normalize_text(page).lower()
    full = normalize_text(name).lower()
    if full and full in text:
        return True
    given, surname = split_name(name)
    if given and surname:
        g, s = normalize_text(given).lower(), normalize_text(surname).lower()
        if re.search(rf"\b{re.escape(s)},\s*{re.escape(g)}\b", text):
            return True
        if re.search(rf"\b{re.escape(g)}\b(?:\s+\S+){{0,2}}\s+\b{re.escape(s)}\b", text):
            return True
    return False
