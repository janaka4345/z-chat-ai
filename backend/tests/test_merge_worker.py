"""Wave 0 scaffolds for merge queue worker (implemented in 04-03)."""

from __future__ import annotations

import pytest


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-03")
@pytest.mark.asyncio
async def test_retry_to_dlq() -> None:
    """MRG-02: Failed merges retry with backoff and land in DLQ at max attempts."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-03")
@pytest.mark.asyncio
async def test_worker_canonical_order_per_parent() -> None:
    """MRG-05: Worker applies merges in canonical order per parent branch."""
