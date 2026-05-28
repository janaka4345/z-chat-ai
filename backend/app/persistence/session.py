from __future__ import annotations

from functools import lru_cache

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.settings import get_settings


@lru_cache(maxsize=1)
def get_async_engine():
    settings = get_settings()
    return create_async_engine(settings.async_database_url, pool_pre_ping=True)


@lru_cache(maxsize=1)
def get_session_factory() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_async_engine(), expire_on_commit=False)


async def dispose_async_engine() -> None:
    engine = get_async_engine()
    await engine.dispose()
    get_async_engine.cache_clear()
    get_session_factory.cache_clear()
