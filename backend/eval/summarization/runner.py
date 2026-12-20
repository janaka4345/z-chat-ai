"""Corpus runner against ContextService summarizer path (D-08)."""

from __future__ import annotations

import hashlib
import json
import re
import sys
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.services.agent_runtime import get_agent_runtime
from app.services.context_service import ContextService
from app.settings import Settings
from eval.summarization.rules import evaluate_rules

SummarizeFn = Callable[[str], Awaitable[str]]

CORPUS_DIR = Path(__file__).resolve().parents[1] / "corpus" / "summarization"
REPORT_PATH = Path(__file__).resolve().parents[1] / "reports" / "summarization-baseline.json"


async def stub_summarize(text: str) -> str:
    """Deterministic condensation from input hash/length — no network (D-08)."""
    retain_markers = re.findall(r"RETAIN:\s*([^\n|]+)", text)
    lines = [line.strip() for line in text.split("\n\n") if line.strip()]
    snippets: list[str] = []
    for line in lines:
        if ": " in line:
            snippets.append(line.split(": ", 1)[1][:60])

    digest = hashlib.sha256(text.encode()).hexdigest()[:6]
    parts = [f"[{digest}|n={len(text)}]", " ".join(snippets[:5])]
    if retain_markers:
        parts.append("Kept: " + "; ".join(marker.strip() for marker in retain_markers))

    return " ".join(parts)[:600]


@dataclass(frozen=True)
class _FixtureBranch:
    id: int


@dataclass(frozen=True)
class _FixtureMessage:
    role: str
    content: str


class _FixtureGraphRepository:
    """In-memory repository so build_context runs offline without Postgres."""

    def __init__(self, turns: list[dict[str, str]]) -> None:
        self._turns = turns

    async def load_branch_ancestry_chain(
        self,
        _session: object,
        _branch_id: int,
    ) -> list[_FixtureBranch]:
        return [_FixtureBranch(id=1)]

    async def load_messages_for_branches(
        self,
        _session: object,
        _branch_ids: list[int],
    ) -> list[_FixtureMessage]:
        return [
            _FixtureMessage(role=turn["role"], content=turn.get("content", ""))
            for turn in self._turns
        ]


def _eval_settings() -> Settings:
    # model_construct bypasses .env so eval thresholds stay deterministic offline.
    return Settings.model_construct(
        database_url="postgresql+psycopg://eval:eval@127.0.0.1/eval",
        app_secret="0123456789abcdef0123456789abcdef",
        context_token_threshold=10,
        context_recent_turns=2,
        summarizer_fallback_turns=3,
    )


def _extract_summary_text(messages: list[dict[str, str]]) -> str:
    for message in messages:
        if message.get("role") != "system":
            continue
        content = message.get("content", "")
        prefix = "Summary of earlier conversation:\n"
        if content.startswith(prefix):
            return content[len(prefix) :]
        if "Summary" in content:
            return content
    return ""


async def run_fixture(
    path: Path,
    *,
    summarize_fn: SummarizeFn | None = None,
) -> dict[str, Any]:
    fixture = json.loads(path.read_text(encoding="utf-8"))
    fixture_id = fixture.get("id", path.stem)

    repository = _FixtureGraphRepository(fixture.get("turns", []))
    service = ContextService(
        repository=repository,
        settings=_eval_settings(),
        summarize_fn=summarize_fn or stub_summarize,
    )

    result = await service.build_context(session=None, branch_id=1)
    summary = _extract_summary_text(result.messages)
    evaluation = evaluate_rules(summary, fixture)

    return {
        "id": fixture_id,
        "domain_tag": fixture.get("domain_tag"),
        "summary_length": len(summary),
        "checks": evaluation["checks"],
        "reasons": evaluation["reasons"],
        "pass": evaluation["pass"],
        "warning": result.warning,
    }


async def run_all(
    *,
    live: bool = False,
    summarize_fn: SummarizeFn | None = None,
) -> dict[str, Any]:
    fixture_paths = sorted(CORPUS_DIR.glob("*.json"))
    if not fixture_paths:
        raise FileNotFoundError(f"No fixtures found in {CORPUS_DIR}")

    effective_summarize_fn: SummarizeFn
    if summarize_fn is not None:
        effective_summarize_fn = summarize_fn
    elif live:
        effective_summarize_fn = get_agent_runtime().summarize
    else:
        effective_summarize_fn = stub_summarize

    fixtures: list[dict[str, Any]] = []
    for path in fixture_paths:
        fixtures.append(
            await run_fixture(path, summarize_fn=effective_summarize_fn)
        )

    overall_pass = all(item["pass"] for item in fixtures)
    report = {
        "mode": "live" if live else "stub",
        "timestamp": datetime.now(UTC).isoformat(),
        "fixtures": fixtures,
        "overall_pass": overall_pass,
    }

    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(
        json.dumps(report, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    if not overall_pass:
        sys.exit(1)

    return report
