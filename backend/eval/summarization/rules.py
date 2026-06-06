"""Rule-based pass/fail checks for summarization eval fixtures (D-09)."""

from __future__ import annotations

import re
from typing import Any


def evaluate_rules(summary: str, fixture: dict[str, Any]) -> dict[str, Any]:
    """Evaluate a summary against fixture rules.

    Returns per-check pass/fail, reasons, and overall pass for the fixture.
    """
    checks: dict[str, bool] = {}
    reasons: dict[str, str] = {}

    turns = fixture.get("turns", [])
    input_nonempty = any(str(turn.get("content", "")).strip() for turn in turns)
    if input_nonempty:
        checks["non_empty"] = bool(summary.strip())
        if not checks["non_empty"]:
            reasons["non_empty"] = "summary empty but input had content"
    else:
        checks["non_empty"] = True

    max_chars = int(fixture.get("max_summary_chars", 2000))
    min_chars = int(fixture.get("min_summary_chars", 1))
    length = len(summary)
    checks["length_bounds"] = min_chars <= length <= max_chars
    if not checks["length_bounds"]:
        reasons["length_bounds"] = (
            f"length {length} not in [{min_chars}, {max_chars}]"
        )

    must_retain = fixture.get("must_retain", [])
    missing = [phrase for phrase in must_retain if phrase not in summary]
    checks["must_retain"] = len(missing) == 0
    if missing:
        reasons["must_retain"] = f"missing phrases: {missing}"

    must_not = fixture.get("must_not_contain", [])
    found: list[str] = []
    for pattern in must_not:
        if pattern.startswith("regex:"):
            if re.search(pattern[6:], summary, re.IGNORECASE):
                found.append(pattern)
        elif pattern in summary:
            found.append(pattern)
    checks["must_not_contain"] = len(found) == 0
    if found:
        reasons["must_not_contain"] = f"forbidden patterns found: {found}"

    passed = all(checks.values())
    return {
        "checks": checks,
        "reasons": reasons,
        "pass": passed,
    }
