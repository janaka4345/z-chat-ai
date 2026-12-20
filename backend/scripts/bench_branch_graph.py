"""Backend Postgres 30 / 100 / 300 branch synthetic load benchmark.

Usage (from backend/):
    uv run python scripts/bench_branch_graph.py
    uv run python scripts/bench_branch_graph.py --tiers 30 100 300 --max-graph-ms 500 --max-ancestry-ms 100
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
import uuid
from collections import deque
from pathlib import Path

from sqlalchemy import delete

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.models.graph import Branch, Thread
from app.persistence.graph_repository import GraphRepository
from app.persistence.session import dispose_async_engine, get_session_factory
from app.settings import DEFAULT_DEV_USER_ID


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Seed 30 / 100 / 300 branches in Postgres and benchmark graph fetch & LTREE ancestry latency.",
    )
    parser.add_argument(
        "--tiers",
        type=int,
        nargs="+",
        default=[30, 100, 300],
        help="Branch count tiers to benchmark (default: 30 100 300).",
    )
    parser.add_argument(
        "--max-graph-ms",
        type=float,
        default=500.0,
        help="Max allowed full-graph keyset fetch latency in ms (default: 500.0).",
    )
    parser.add_argument(
        "--max-ancestry-ms",
        type=float,
        default=100.0,
        help="Max allowed LTREE ancestry query latency in ms (default: 100.0).",
    )
    return parser


async def _seed_tree(
    repo: GraphRepository,
    session,
    *,
    owner_id: uuid.UUID,
    target_count: int,
) -> tuple[uuid.UUID, int]:
    thread, root = await repo.create_thread_with_root_branch(
        session, owner_id=owner_id
    )
    queue: deque[tuple[Branch, int]] = deque([(root, 1)])
    created = 1
    deepest_branch_id = root.id

    while created < target_count and queue:
        parent, depth = queue.popleft()
        fan_out = 3 if depth < 3 else 2
        for idx in range(1, fan_out + 1):
            if created >= target_count:
                break
            child = await repo.add_child_branch(
                session,
                thread_id=thread.id,
                parent_branch_id=parent.id,
                path=f"{parent.path}.c{idx}",
            )
            created += 1
            deepest_branch_id = child.id
            if depth < 7:
                queue.append((child, depth + 1))

    await session.commit()
    return thread.id, deepest_branch_id


async def _run_benchmark(
    *,
    tiers: list[int],
    max_graph_ms: float,
    max_ancestry_ms: float,
) -> int:
    repo = GraphRepository()
    factory = get_session_factory()
    results: list[dict[str, object]] = []
    passed = True

    try:
        for tier in tiers:
            async with factory() as session:
                thread_id, deepest_branch_id = await _seed_tree(
                    repo,
                    session,
                    owner_id=DEFAULT_DEV_USER_ID,
                    target_count=tier,
                )
                try:
                    # 1. Measure full paginated graph fetch (limit=100 per page)
                    t0 = time.perf_counter()
                    fetched = 0
                    after_created_at = None
                    after_id = None
                    while True:
                        rows = await repo.list_branches_keyset(
                            session,
                            thread_id=thread_id,
                            after_created_at=after_created_at,
                            after_id=after_id,
                            limit=100,
                        )
                        fetched += len(rows)
                        if len(rows) < 100:
                            break
                        last_branch = rows[-1][0]
                        after_created_at = last_branch.created_at
                        after_id = last_branch.id
                    graph_ms = round((time.perf_counter() - t0) * 1000, 2)

                    # 2. Measure single-query LTREE ancestry lookup on deepest branch
                    t1 = time.perf_counter()
                    ancestry = await repo.load_branch_ancestry_chain(
                        session, deepest_branch_id
                    )
                    ancestry_ms = round((time.perf_counter() - t1) * 1000, 2)

                    tier_ok = (
                        fetched == tier
                        and len(ancestry) >= 1
                        and graph_ms <= max_graph_ms
                        and ancestry_ms <= max_ancestry_ms
                    )
                    if not tier_ok:
                        passed = False

                    results.append(
                        {
                            "tier": tier,
                            "fetched": fetched,
                            "ancestry_depth": len(ancestry),
                            "graph_fetch_ms": graph_ms,
                            "ancestry_ms": ancestry_ms,
                            "pass": tier_ok,
                        }
                    )
                finally:
                    await session.execute(
                        delete(Thread).where(Thread.id == thread_id)
                    )
                    await session.commit()
    finally:
        await dispose_async_engine()

    print(
        json.dumps(
            {
                "thresholds": {
                    "max_graph_ms": max_graph_ms,
                    "max_ancestry_ms": max_ancestry_ms,
                },
                "results": results,
                "overall_pass": passed,
            },
            indent=2,
        )
    )
    return 0 if passed else 1


def main(argv: list[str] | None = None) -> int:
    if sys.platform.startswith("win"):
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    args = build_parser().parse_args(argv)
    return asyncio.run(
        _run_benchmark(
            tiers=args.tiers,
            max_graph_ms=args.max_graph_ms,
            max_ancestry_ms=args.max_ancestry_ms,
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
