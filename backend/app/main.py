from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401  (registra as tabelas)
from app.api.routes import dashboard, filaments, imports, orders, products, settings as settings_routes
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    # MVP: cria as tabelas no startup. Em produção, trocar por migrações Alembic.
    Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="ERP Lite 3D",
    description="ETL de pedidos da Shopee, lucro líquido real e controle de filamento.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"]
)
for router in (imports.router, dashboard.router, orders.router, filaments.router, products.router, settings_routes.router):
    app.include_router(router)


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "ok"}

