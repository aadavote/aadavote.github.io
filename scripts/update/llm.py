"""Model access for the update pipeline.

AnthropicLLM calls the Messages API through the official `anthropic` SDK, which is
imported only when the class is constructed (it is installed in CI from
scripts/update/requirements.txt). FixtureLLM replays recorded answers so the
pipeline can run offline without the SDK.

API usage follows the current Claude API documentation:
- model id from config/update.json (default claude-opus-5-5)
- adaptive thinking, depth through output_config.effort
- server-side web search tool (type from config, default web_search_20260209)
  with max_uses and allowed_domains; no forced tool_choice
- structured output through output_config.format (json_schema)
- streaming with get_final_message() for long outputs
- stop_reason handling: pause_turn is resumed, refusal and max_tokens are reported
- server-side refusal fallback (beta server-side-fallback-2026-07-01, fallbacks="default")
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class LLMResult:
    ok: bool
    text: str = ""
    data: Any = None
    citations: list[dict] = field(default_factory=list)
    stop_reason: str | None = None
    refusal_category: str | None = None
    model: str | None = None
    error: str | None = None


@dataclass
class Usage:
    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_input_tokens: int = 0
    cache_creation_input_tokens: int = 0
    web_search_requests: int = 0
    refusals: int = 0
    fallbacks: int = 0
    models: dict = field(default_factory=dict)
    by_purpose: dict = field(default_factory=dict)

    def add(self, purpose: str, usage: Any, model: str | None) -> None:
        self.calls += 1
        it = int(getattr(usage, "input_tokens", 0) or 0)
        ot = int(getattr(usage, "output_tokens", 0) or 0)
        self.input_tokens += it
        self.output_tokens += ot
        self.cache_read_input_tokens += int(getattr(usage, "cache_read_input_tokens", 0) or 0)
        self.cache_creation_input_tokens += int(getattr(usage, "cache_creation_input_tokens", 0) or 0)
        stu = getattr(usage, "server_tool_use", None)
        ws = int(getattr(stu, "web_search_requests", 0) or 0) if stu is not None else 0
        self.web_search_requests += ws
        if model:
            self.models[model] = self.models.get(model, 0) + 1
        step = purpose.split(".")[0]
        b = self.by_purpose.setdefault(step, {"calls": 0, "input_tokens": 0, "output_tokens": 0, "web_search_requests": 0})
        b["calls"] += 1
        b["input_tokens"] += it
        b["output_tokens"] += ot
        b["web_search_requests"] += ws

    def as_dict(self) -> dict:
        return {
            "calls": self.calls, "input_tokens": self.input_tokens, "output_tokens": self.output_tokens,
            "cache_read_input_tokens": self.cache_read_input_tokens,
            "cache_creation_input_tokens": self.cache_creation_input_tokens,
            "web_search_requests": self.web_search_requests, "refusals": self.refusals,
            "fallbacks": self.fallbacks, "models": dict(self.models), "by_step": dict(self.by_purpose),
        }


def parse_json_text(text: str) -> Any:
    """Parse JSON from a structured-output text block (tolerates surrounding whitespace)."""
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", text, re.S)
        if m:
            return json.loads(m.group(0))
        raise


class AnthropicLLM:
    def __init__(self, config: dict):
        import anthropic  # lazy: only needed for real runs

        self._anthropic = anthropic
        self.client = anthropic.Anthropic(max_retries=4)
        self.config = config
        self.usage = Usage()
        fb = config.get("server_side_fallback") or {}
        self.fallback_enabled = bool(fb.get("enabled", True))
        self.fallback_beta = fb.get("beta", "server-side-fallback-2026-07-01")
        self.fallbacks = fb.get("fallbacks", "default")

    def web_search_tool(self, allowed_domains: list[str] | None, max_uses: int) -> dict:
        tool = {"type": self.config.get("web_search_tool_type", "web_search_20260209"), "name": "web_search",
                "max_uses": int(max_uses)}
        if allowed_domains:
            tool["allowed_domains"] = sorted(set(allowed_domains))
        return tool

    def _stream_once(self, params: dict):
        stream_kwargs = dict(params)
        if self.fallback_enabled:
            stream_kwargs["betas"] = [self.fallback_beta]
            stream_kwargs["fallbacks"] = self.fallbacks
            try:
                with self.client.beta.messages.stream(**stream_kwargs) as stream:
                    return stream.get_final_message()
            except TypeError:
                # Older SDK without a typed `fallbacks` argument: send it as an extra body field.
                stream_kwargs.pop("fallbacks", None)
                stream_kwargs["extra_body"] = {"fallbacks": self.fallbacks}
                with self.client.beta.messages.stream(**stream_kwargs) as stream:
                    return stream.get_final_message()
        with self.client.messages.stream(**stream_kwargs) as stream:
            return stream.get_final_message()

    def call(self, *, purpose: str, system: str, user: str, model: str, effort: str, max_tokens: int,
             tools: list[dict] | None = None, schema: dict | None = None) -> LLMResult:
        anthropic = self._anthropic
        output_config: dict = {"effort": effort}
        if schema is not None:
            output_config["format"] = {"type": "json_schema", "schema": schema}
        messages: list[dict] = [{"role": "user", "content": user}]
        params: dict = {
            "model": model,
            "max_tokens": int(max_tokens),
            "system": system,
            "messages": messages,
            "thinking": {"type": "adaptive"},
            "output_config": output_config,
        }
        if tools:
            params["tools"] = tools
        texts: list[str] = []
        citations: list[dict] = []
        final = None
        try:
            for _ in range(int(self.config.get("max_continuations", 5)) + 1):
                msg = self._stream_once(params)
                final = msg
                self.usage.add(purpose, getattr(msg, "usage", None), getattr(msg, "model", None))
                for block in msg.content or []:
                    btype = getattr(block, "type", None)
                    if btype == "text":
                        texts.append(block.text)
                        for c in getattr(block, "citations", None) or []:
                            url = getattr(c, "url", None)
                            if url:
                                citations.append({"url": url, "title": getattr(c, "title", "") or "",
                                                  "cited_text": getattr(c, "cited_text", "") or ""})
                    elif btype == "fallback":
                        self.usage.fallbacks += 1
                if msg.stop_reason == "pause_turn":
                    # Resume the server-side tool loop: send the paused turn back unchanged.
                    params["messages"] = messages + [{"role": "assistant", "content": msg.content}]
                    continue
                break
        except anthropic.RateLimitError:
            return LLMResult(False, error="rate limited")
        except anthropic.APIStatusError as exc:
            return LLMResult(False, error=f"API error {exc.status_code}")
        except anthropic.APIConnectionError:
            return LLMResult(False, error="connection error")
        if final is None:
            return LLMResult(False, error="no response")
        stop = final.stop_reason
        model_served = getattr(final, "model", None)
        if stop == "refusal":
            self.usage.refusals += 1
            details = getattr(final, "stop_details", None)
            category = getattr(details, "category", None) if details else None
            return LLMResult(False, stop_reason=stop, refusal_category=category, model=model_served, error="refusal")
        if stop == "pause_turn":
            return LLMResult(False, stop_reason=stop, model=model_served, error="paused too many times")
        if stop == "max_tokens":
            return LLMResult(False, text="".join(texts), stop_reason=stop, model=model_served, error="max_tokens reached")
        text = "".join(texts)
        result = LLMResult(True, text=text, citations=citations, stop_reason=stop, model=model_served)
        if schema is not None:
            try:
                result.data = parse_json_text(text)
            except (json.JSONDecodeError, ValueError):
                return LLMResult(False, text=text, stop_reason=stop, model=model_served, error="invalid JSON output")
        return result


class FixtureLLM:
    """Replays recorded answers from <fixtures>/llm/<purpose>.json.

    A fixture file holds {"text": ..., "citations": [...]} for search calls or
    {"data": {...}} for structured calls. Missing translation fixtures fall back to
    a deterministic placeholder so dry runs exercise the whole flow.
    """

    def __init__(self, fixtures_dir: Path, config: dict):
        self.dir = Path(fixtures_dir) / "llm"
        self.config = config
        self.usage = Usage()
        self.calls: list[dict] = []

    def web_search_tool(self, allowed_domains: list[str] | None, max_uses: int) -> dict:
        tool = {"type": self.config.get("web_search_tool_type", "web_search_20260209"), "name": "web_search",
                "max_uses": int(max_uses)}
        if allowed_domains:
            tool["allowed_domains"] = sorted(set(allowed_domains))
        return tool

    def call(self, *, purpose: str, system: str, user: str, model: str, effort: str, max_tokens: int,
             tools: list[dict] | None = None, schema: dict | None = None) -> LLMResult:
        self.calls.append({"purpose": purpose, "system": system, "user": user, "model": model,
                           "tools": tools, "schema": schema is not None})
        self.usage.calls += 1
        path = self.dir / f"{purpose}.json"
        if path.is_file():
            rec = json.loads(path.read_text(encoding="utf-8"))
            if rec.get("refusal"):
                self.usage.refusals += 1
                return LLMResult(False, stop_reason="refusal", refusal_category=rec.get("category"), error="refusal",
                                 model="fixture")
            return LLMResult(True, text=rec.get("text", ""), data=rec.get("data"), citations=rec.get("citations", []),
                             stop_reason="end_turn", model="fixture")
        if purpose.startswith("translate.") and schema is not None:
            try:
                payload = json.loads(user.split("ITEMS_JSON:", 1)[1])
            except (IndexError, json.JSONDecodeError):
                payload = []
            lang = purpose.split(".")[1]
            return LLMResult(True, data={"items": [{"key": it["key"], "text": f"[{lang}] {it['text']}"} for it in payload]},
                             stop_reason="end_turn", model="fixture")
        return LLMResult(False, error="no fixture", model="fixture")
