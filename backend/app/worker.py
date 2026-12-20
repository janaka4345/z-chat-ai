from __future__ import annotations

import argparse
import asyncio
import logging
import signal
import sys

from app.observability.logging import configure_observability_logging
from app.observability.sentry import init_sentry
from app.persistence.session import dispose_async_engine, get_session_factory
from app.services.merge_worker import MergeQueueWorker
from app.settings import get_settings

log = logging.getLogger(__name__)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m app.worker",
        description="Run the standalone z-chat-ai merge-queue worker.",
    )
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=1.0,
        help="Polling interval in seconds (default: 1.0).",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Process one bounded batch and exit.",
    )
    return parser


async def run_worker(*, poll_interval: float = 1.0, once: bool = False) -> int:
    settings = get_settings()
    init_sentry(settings.sentry_dsn)
    configure_observability_logging()

    session_factory = get_session_factory()
    worker = MergeQueueWorker(
        session_factory,
        settings=settings,
        poll_interval_seconds=poll_interval,
    )

    try:
        if once:
            async with session_factory() as session:
                processed = await worker.run_once(
                    session,
                    max_events=settings.merge_tick_batch_size,
                )
                await session.commit()
            log.info("merge worker processed %s events in --once mode", processed)
            return processed

        stop_event = asyncio.Event()
        loop = asyncio.get_running_loop()

        def _request_shutdown() -> None:
            log.info("shutdown signal received; stopping merge worker")
            stop_event.set()

        for sig in (signal.SIGINT, signal.SIGTERM):
            try:
                loop.add_signal_handler(sig, _request_shutdown)
            except NotImplementedError:
                # Windows event loops do not support add_signal_handler; fall back to signal.signal.
                signal.signal(
                    sig,
                    lambda _s, _f: loop.call_soon_threadsafe(_request_shutdown),
                )

        worker.start()
        log.info("standalone merge queue worker started (poll_interval=%ss)", poll_interval)
        await stop_event.wait()
        await worker.stop()
        log.info("standalone merge queue worker stopped cleanly")
        return 0
    finally:
        await dispose_async_engine()


def main(argv: list[str] | None = None) -> int:
    if sys.platform.startswith("win"):
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    args = build_parser().parse_args(argv)
    asyncio.run(run_worker(poll_interval=args.poll_interval, once=args.once))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
