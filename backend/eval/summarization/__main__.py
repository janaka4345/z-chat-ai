"""CLI entry: uv run python -m eval.summarization (D-11)."""

from __future__ import annotations

import argparse
import asyncio


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Offline summarization quality eval against ContextService",
    )
    parser.parse_args()
    from eval.summarization.runner import run_all

    asyncio.run(run_all())


if __name__ == "__main__":
    main()
