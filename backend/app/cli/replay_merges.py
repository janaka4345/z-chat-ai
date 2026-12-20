from __future__ import annotations

import argparse
import asyncio
import json
import sys
import uuid

from app.observability.logging import configure_observability_logging
from app.persistence.session import dispose_async_engine, get_session_factory
from app.services.merge_replay_service import MergeReplayService


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m app.cli.replay_merges",
        description=(
            "Safe-mode merge-event replay CLI (defaults to dry-run; pass --apply to mutate)."
        ),
    )
    parser.add_argument(
        "--event-id",
        type=int,
        default=None,
        help="Replay a single merge event by ID.",
    )
    parser.add_argument(
        "--thread-id",
        type=uuid.UUID,
        default=None,
        help="Scope replay to merge events belonging to a thread UUID.",
    )
    parser.add_argument(
        "--status",
        choices=["dlq", "pending", "succeeded"],
        default=None,
        help="Scope replay to merge events with a given status (e.g., dlq).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=100,
        help="Maximum candidate events to inspect/replay (1..500, default: 100).",
    )
    parser.add_argument(
        "--operator",
        default="cli-operator",
        help="Operator identifier written to the structured audit log.",
    )
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Preview candidate/replayed/skipped events without mutating Postgres (default).",
    )
    mode_group.add_argument(
        "--apply",
        action="store_true",
        default=False,
        help="Actually reset eligible merge events to pending for worker processing.",
    )
    return parser


async def _run(args: argparse.Namespace) -> int:
    configure_observability_logging()
    dry_run = not args.apply
    session_factory = get_session_factory()
    service = MergeReplayService()
    try:
        async with session_factory() as session:
            result = await service.replay(
                session,
                operator=args.operator,
                event_id=args.event_id,
                thread_id=args.thread_id,
                status=args.status,
                dry_run=dry_run,
                limit=args.limit,
            )
            if not dry_run:
                await session.commit()
    finally:
        await dispose_async_engine()

    print(
        json.dumps(
            {
                "dry_run": result.dry_run,
                "candidate_count": result.candidate_count,
                "replayed_count": result.replayed_count,
                "skipped_count": result.skipped_count,
                "candidate_ids": result.candidate_ids,
                "replayed_ids": result.replayed_ids,
                "skipped_ids": result.skipped_ids,
            },
            indent=2,
        )
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    if sys.platform.startswith("win"):
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.event_id is None and args.thread_id is None and args.status is None:
        parser.error("At least one scope flag (--event-id, --thread-id, or --status) is required.")
    return asyncio.run(_run(args))


if __name__ == "__main__":
    raise SystemExit(main())
