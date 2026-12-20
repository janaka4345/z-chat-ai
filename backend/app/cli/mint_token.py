from __future__ import annotations

import argparse
import os
import sys

from app.auth.tokens import mint_bearer_token
from app.settings import get_settings


def _resolve_app_secret() -> str:
    env_secret = os.environ.get("APP_SECRET")
    if env_secret:
        return env_secret
    return get_settings().app_secret


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m app.cli.mint_token",
        description="Mint an HMAC-SHA256 signed bearer token for a user UUID.",
    )
    parser.add_argument("user_id", help="Target user UUID")
    args = parser.parse_args(argv)

    try:
        app_secret = _resolve_app_secret()
        token = mint_bearer_token(args.user_id, app_secret)
    except Exception as exc:  # noqa: BLE001
        print(f"error: {exc}", file=sys.stderr)
        return 1

    print(token)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
