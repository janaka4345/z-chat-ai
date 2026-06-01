"""Wave 0 scaffolds for merge pipeline (implemented in 04-03)."""

from __future__ import annotations

import pytest


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-03")
@pytest.mark.asyncio
async def test_merge_appends_block() -> None:
    """MRG-01: Successful merge appends structured merge_block to parent transcript."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-03")
@pytest.mark.asyncio
async def test_merge_idempotency() -> None:
    """MRG-03: Duplicate idempotency_key returns success without second block."""


@pytest.mark.skip(reason="Wave 0 scaffold — implemented in 04-03")
@pytest.mark.asyncio
async def test_out_of_order_canonical_order() -> None:
    """MRG-05: Out-of-order arrivals reorder by (created_at, merge_event_id)."""
