from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any, AsyncGenerator, Dict, List

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from database import get_connection, row_to_dict, utc_now
from engines.render_engine import render_engine
from schemas import RenderRequest

router = APIRouter(prefix="/api/render", tags=["render"])

# In-memory live progress store for instant SSE delivery
_ACTIVE_JOBS: Dict[str, Dict[str, Any]] = {}


def _update_job(
    job_id: str,
    status: str,
    progress: int,
    stage_message: str,
    output_path: str = "",
    error_message: str = "",
) -> None:
    state = {
        "id": job_id,
        "status": status,
        "progress": progress,
        "stage_message": stage_message,
        "output_path": output_path,
        "error_message": error_message,
    }
    _ACTIVE_JOBS[job_id] = state
    conn = get_connection()
    conn.execute(
        """
        UPDATE render_jobs SET
            status = ?, progress = ?, stage_message = ?,
            output_path = ?, error_message = ?, updated_at = ?
        WHERE id = ?
        """,
        (status, progress, stage_message, output_path, error_message, utc_now(), job_id),
    )
    conn.commit()
    conn.close()


async def _run_render_task(job_id: str, project_id: str, resolution_override: str, aspect_override: str) -> None:
    try:
        conn = get_connection()
        proj_row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row:
            conn.close()
            _update_job(job_id, "failed", 0, "Gagal", error_message="Proyek tidak ditemukan.")
            return

        project = row_to_dict(proj_row)
        if resolution_override:
            project["resolution"] = resolution_override
        if aspect_override:
            project["aspect_ratio"] = aspect_override

        scene_rows = conn.execute(
            "SELECT * FROM scenes WHERE project_id = ? ORDER BY order_index ASC", (project_id,)
        ).fetchall()
        scenes = [row_to_dict(s) for s in scene_rows]

        char_rows = conn.execute("SELECT * FROM characters").fetchall()
        characters_map = {r["id"]: row_to_dict(r) for r in char_rows}

        brand_row = None
        if project.get("brand_kit_id"):
            brand_row = conn.execute(
                "SELECT * FROM brand_kits WHERE id = ?", (project["brand_kit_id"],)
            ).fetchone()
        if not brand_row:
            brand_row = conn.execute(
                "SELECT * FROM brand_kits WHERE is_default = 1 LIMIT 1"
            ).fetchone()
        brand_kit = row_to_dict(brand_row) if brand_row else None
        conn.close()

        def on_progress(pct: int, msg: str) -> None:
            _update_job(job_id, "processing", pct, msg)

        _update_job(job_id, "processing", 5, "Memulai penyusunan video...")
        output_path = await render_engine.render_project(
            project=project,
            scenes=scenes,
            characters_map=characters_map,
            brand_kit=brand_kit,
            on_progress=on_progress,
        )

        conn = get_connection()
        conn.execute(
            "UPDATE projects SET status = ?, last_render_path = ?, updated_at = ? WHERE id = ?",
            ("rendered", str(output_path), utc_now(), project_id),
        )
        conn.commit()
        conn.close()

        _update_job(job_id, "completed", 100, "Video siap!", output_path=str(output_path))
    except Exception as exc:
        _update_job(
            job_id,
            "failed",
            0,
            "Terjadi kendala saat membuat video.",
            error_message=str(exc),
        )


def _run_render_task_sync(
    job_id: str, project_id: str, resolution_override: str, aspect_override: str
) -> None:
    """Execute render in a background worker thread so the FastAPI event loop never freezes."""
    asyncio.run(_run_render_task(job_id, project_id, resolution_override, aspect_override))


@router.post("/start")
async def start_render(payload: RenderRequest) -> Dict[str, Any]:
    conn = get_connection()
    proj = conn.execute("SELECT id FROM projects WHERE id = ?", (payload.project_id,)).fetchone()
    if not proj:
        conn.close()
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan.")

    job_id = f"job_{uuid.uuid4().hex[:10]}"
    now = utc_now()
    conn.execute(
        """
        INSERT INTO render_jobs (
            id, project_id, status, progress, stage_message,
            output_path, error_message, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (job_id, payload.project_id, "queued", 0, "Menyiapkan antrean video...", "", "", now, now),
    )
    conn.commit()
    conn.close()

    _ACTIVE_JOBS[job_id] = {
        "id": job_id,
        "status": "queued",
        "progress": 0,
        "stage_message": "Menyiapkan antrean video...",
        "output_path": "",
        "error_message": "",
    }

    asyncio.create_task(
        asyncio.to_thread(
            _run_render_task_sync,
            job_id,
            payload.project_id,
            payload.resolution or "",
            payload.aspect_ratio or "",
        )
    )
    return _ACTIVE_JOBS[job_id]


@router.get("/project/{project_id}")
def list_project_render_jobs(project_id: str) -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM render_jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 20",
        (project_id,),
    ).fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.get("/{job_id}")
def get_render_status(job_id: str) -> Dict[str, Any]:
    if job_id in _ACTIVE_JOBS:
        return _ACTIVE_JOBS[job_id]
    conn = get_connection()
    row = conn.execute("SELECT * FROM render_jobs WHERE id = ?", (job_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Proses render tidak ditemukan.")
    return row_to_dict(row)


@router.get("/{job_id}/stream")
async def stream_render_progress(job_id: str) -> StreamingResponse:
    async def event_generator() -> AsyncGenerator[str, None]:
        last_payload = ""
        for _ in range(900):  # up to ~15 minutes
            state = _ACTIVE_JOBS.get(job_id)
            if not state:
                conn = get_connection()
                row = conn.execute("SELECT * FROM render_jobs WHERE id = ?", (job_id,)).fetchone()
                conn.close()
                if not row:
                    yield f"data: {json.dumps({'status': 'failed', 'error_message': 'Proses tidak ditemukan.'})}\n\n"
                    return
                state = row_to_dict(row)

            payload = json.dumps(state)
            if payload != last_payload:
                yield f"data: {payload}\n\n"
                last_payload = payload

            if state.get("status") in ("completed", "failed"):
                return
            await asyncio.sleep(0.5)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
