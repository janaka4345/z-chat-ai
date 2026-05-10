import os

import pytest


@pytest.fixture(autouse=True)
def _test_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+psycopg://zchat:zchat_dev_password@127.0.0.1:5432/zchat",
    )
    monkeypatch.setenv("APP_SECRET", "0123456789abcdef0123456789abcdef")
