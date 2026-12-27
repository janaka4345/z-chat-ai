"""CLI entry: uv run python -m eval.summarization [--live] (D-11)."""

from __future__ import annotations

import argparse
import asyncio


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Summarization quality eval against ContextService (stub by default, --live for AgentRuntime)",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Run corpus against AgentRuntime.summarize() instead of the offline deterministic stub.",
    )
    return parser


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    from eval.summarization.runner import run_all

    asyncio.run(run_all(live=args.live))


if __name__ == "__main__":
    main()
