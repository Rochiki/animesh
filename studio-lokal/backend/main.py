from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any, AsyncGenerator, Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import WORKSPACE_DIR
from database import init_db
from routers import assets, brand_kits, characters, podcast, projects, render, settings
from utils.ffmpeg_utils import check_ffmpeg_health


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    init_db()
    yield


app = FastAPI(
    title="Studio Produksi Video & Film AI Lokal",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(assets.router)
app.include_router(brand_kits.router)
app.include_router(characters.router)
app.include_router(podcast.router)
app.include_router(render.router)
app.include_router(settings.router)


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "workspace": str(WORKSPACE_DIR),
        "video_engine": check_ffmpeg_health(),
    }
