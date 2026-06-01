"""Wave 0 scaffolds for streaming SSE pipeline (implemented in 04-02)."""

from __future__ import annotations

import pytest


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-02")
@pytest.mark.asyncio
async def test_message_stream_sse() -> None:
    """CTX-01: POST /messages returns text/event-stream with token deltas."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-02")
@pytest.mark.asyncio
async def test_sse_event_format() -> None:
    """CTX-05: SSE payloads use minimal JSON token and done events."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-02")
@pytest.mark.asyncio
async def test_summarizer_fallback_warning() -> None:
    """CTX-04: Summarizer failure emits warning.kind=summarizer_fallback."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-02")
@pytest.mark.asyncio
async def test_lock_released_after_persist() -> None:
    """CTX-06: Stream lock releases only after final assistant message persists."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-02")
@pytest.mark.asyncio
async def test_mid_stream_failure_persists_partial() -> None:
    """CTX-06 / D-04: Mid-stream failure persists partial output and structured error."""
