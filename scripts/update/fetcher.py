"""Deterministic page fetching for verification.

Pages are downloaded as bytes and reduced to text. Nothing on a page is executed,
no links are followed except HTTP redirects, and only http(s) URLs are fetched.
"""

from __future__ import annotations

import hashlib
import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from .common import hostname
from .textcheck import page_text


@dataclass
class Page:
    url: str
    final_url: str
    ok: bool
    text: str
    error: str | None = None


class _NoCrossSchemeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.lower().startswith(("http://", "https://")):
            return None
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class Fetcher:
    def __init__(self, timeout: float = 30, max_bytes: int = 8_000_000, user_agent: str = "da-voter-guide-update/1.0"):
        self.timeout = timeout
        self.max_bytes = max_bytes
        self.user_agent = user_agent
        self._cache: dict[str, Page] = {}
        self._opener = urllib.request.build_opener(_NoCrossSchemeRedirect())

    def fetch(self, url: str) -> Page:
        if url in self._cache:
            return self._cache[url]
        page = self._fetch(url)
        self._cache[url] = page
        return page

    def _fetch(self, url: str) -> Page:
        if not hostname(url):
            return Page(url, url, False, "", "unsupported URL")
        req = urllib.request.Request(url, headers={
            "User-Agent": self.user_agent,
            "Accept": "text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.1",
        })
        try:
            with self._opener.open(req, timeout=self.timeout) as resp:
                ctype = resp.headers.get("Content-Type", "")
                body = resp.read(self.max_bytes + 1)
                final = resp.geturl()
        except (urllib.error.URLError, OSError, ValueError) as exc:
            return Page(url, url, False, "", f"fetch failed: {type(exc).__name__}")
        if len(body) > self.max_bytes:
            return Page(url, final, False, "", "page too large")
        return Page(url, final, True, page_text(body, ctype))


class FixtureFetcher:
    """Serves pages from fixtures/pages/index.json ({url: filename}); never uses the network."""

    def __init__(self, fixtures_dir: Path):
        self.dir = Path(fixtures_dir) / "pages"
        index_path = self.dir / "index.json"
        self.index = json.loads(index_path.read_text(encoding="utf-8")) if index_path.is_file() else {}

    def fetch(self, url: str) -> Page:
        name = self.index.get(url) or (hashlib.sha1(url.encode("utf-8")).hexdigest()[:16] + ".html")
        path = self.dir / name
        if not path.is_file():
            return Page(url, url, False, "", "not in fixtures")
        body = path.read_bytes()
        ctype = "application/pdf" if name.endswith(".pdf") else ("text/plain" if name.endswith(".txt") else "text/html")
        return Page(url, url, True, page_text(body, ctype))
