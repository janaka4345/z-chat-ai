from __future__ import annotations

import json
import logging
import sys
from datetime import datetime, timezone


class JsonFormatter(logging.Formatter):
    """Emit ERROR-level records as single-line JSON for operator grep/scrape."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "level": record.levelname,
            "message": record.getMessage(),
            "timestamp": datetime.fromtimestamp(
                record.created, tz=timezone.utc
            ).isoformat(),
            "logger": record.name,
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload)


def outcome_from_status_code(status_code: int) -> str:
    """Map HTTP status to access-log outcome bucket (D-01)."""
    if status_code >= 500:
        return "server_error"
    if status_code >= 400:
        return "client_error"
    return "success"


def configure_observability_logging() -> None:
    """Wire stdout handlers for access lines and JSON ERROR formatting."""
    _enable_application_loggers()
    access_handler = logging.StreamHandler(sys.stdout)
    access_handler.setFormatter(logging.Formatter("%(message)s"))

    access_logger = logging.getLogger("access")
    access_logger.handlers.clear()
    access_logger.addHandler(access_handler)
    access_logger.propagate = False
    access_logger.setLevel(logging.INFO)

    root = logging.getLogger()
    if not any(
        isinstance(handler, logging.StreamHandler)
        and handler.formatter.__class__ is JsonFormatter
        for handler in root.handlers
    ):
        error_handler = logging.StreamHandler(sys.stdout)
        error_handler.setLevel(logging.ERROR)
        error_handler.setFormatter(JsonFormatter())
        root.addHandler(error_handler)


access_log = logging.getLogger("access")

_APPLICATION_LOGGERS = ("app", "app.main", "access", "authz.audit")


def _enable_application_loggers() -> None:
    """Alembic fileConfig disables unknown loggers — re-enable app loggers."""
    for logger_name in _APPLICATION_LOGGERS:
        app_logger = logging.getLogger(logger_name)
        app_logger.disabled = False
