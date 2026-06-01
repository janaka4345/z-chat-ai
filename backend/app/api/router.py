from __future__ import annotations

from fastapi import APIRouter

from app.api.admin import router as admin_router
from app.api.branches import router as branches_router
from app.api.threads import router as threads_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(threads_router)
api_router.include_router(branches_router)
api_router.include_router(admin_router)
