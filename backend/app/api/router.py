from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.admin import router as admin_router
from app.api.branches import router as branches_router
from app.api.internal import router as internal_router
from app.api.merge_events import router as merge_events_router
from app.api.threads import router as threads_router
from app.dependencies.feature_flags import require_private_alpha

_private_alpha_gate = [Depends(require_private_alpha)]

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(threads_router, dependencies=_private_alpha_gate)
api_router.include_router(branches_router, dependencies=_private_alpha_gate)
api_router.include_router(merge_events_router, dependencies=_private_alpha_gate)
api_router.include_router(admin_router, dependencies=_private_alpha_gate)
api_router.include_router(internal_router)
