from fastapi import APIRouter

from app.api.v1 import auth, dashboard, gallery, generation, health, projects, uploads

api_router = APIRouter(prefix="/api/v1")
for module in (health, auth, projects, uploads, generation, gallery, dashboard):
    api_router.include_router(module.router)
