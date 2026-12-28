from fastapi import APIRouter

from app.api.v1 import auth, dashboard, health, projects

api_router = APIRouter(prefix="/api/v1")
for module in (health, auth, projects, dashboard):
    api_router.include_router(module.router)
