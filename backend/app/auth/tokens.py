from __future__ import annotations

import base64
import hashlib
import hmac
from uuid import UUID


def _sign_payload(payload_b64: str, app_secret: str) -> str:
    return hmac.new(
        app_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()


def mint_bearer_token(user_id: UUID | str, app_secret: str) -> str:
    """Mint an HMAC-SHA256 signed bearer token: ``<base64url(user_id)>.<hmac_sha256>``."""
    if len(app_secret) < 16:
        raise ValueError("APP_SECRET must be at least 16 characters")
    parsed_id = user_id if isinstance(user_id, UUID) else UUID(str(user_id))
    payload = (
        base64.urlsafe_b64encode(str(parsed_id).encode("utf-8"))
        .rstrip(b"=")
        .decode("ascii")
    )
    signature = _sign_payload(payload, app_secret)
    return f"{payload}.{signature}"


def verify_bearer_token(token: str, app_secret: str) -> UUID:
    """Verify an HMAC-SHA256 signed bearer token in constant time and return its user UUID."""
    if not token or not app_secret:
        raise ValueError("Missing token or secret")

    parts = token.split(".")
    if len(parts) != 2 or not parts[0] or not parts[1]:
        raise ValueError("Malformed bearer token")

    payload, provided_signature = parts
    try:
        expected_signature = _sign_payload(payload, app_secret)
    except UnicodeEncodeError as exc:
        raise ValueError("Invalid token encoding") from exc

    if not hmac.compare_digest(expected_signature, provided_signature):
        raise ValueError("Invalid bearer token signature")

    padded = payload + "=" * (-len(payload) % 4)
    try:
        decoded = base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8")
        return UUID(decoded)
    except Exception as exc:
        raise ValueError("Invalid bearer token payload") from exc
