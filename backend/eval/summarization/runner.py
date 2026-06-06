"""Corpus runner against ContextService summarizer path (D-08)."""

from __future__ import annotations

import hashlib
import re
from typing import Any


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
