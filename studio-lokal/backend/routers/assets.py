from __future__ import annotations

import os
import platform
import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse

from config import BRAND_KITS_DIR, CHARACTERS_DIR, WORKSPACE_DIR, get_project_dirs
from utils.ffmpeg_utils import probe_media_duration

router = APIRouter(prefix="/api/assets", tags=["assets"])


@router.post("/upload")
async def upload_asset(
    file: UploadFile = File(...),
    category: str = Form("project"),
    project_id: str = Form(""),
) -> Dict[str, Any]:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Nama file tidak valid.")

    ext = Path(file.filename).suffix.lower()
    safe_stem = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in Path(file.filename).stem)[:48]
    unique_name = f"{safe_stem}_{uuid.uuid4().hex[:6]}{ext}"

    if category == "brand_kit":
        target_dir = BRAND_KITS_DIR
    elif category == "character":
        target_dir = CHARACTERS_DIR
    elif project_id:
        target_dir = get_project_dirs(project_id)["assets"]
    else:
        target_dir = WORKSPACE_DIR / "uploads"
        target_dir.mkdir(parents=True, exist_ok=True)

    dest = target_dir / unique_name
    content = await file.read()
    dest.write_bytes(content)

    duration = 0.0
    if ext in (".mp3", ".wav", ".m4a", ".ogg", ".aac", ".mp4", ".mov", ".webm", ".mkv"):
        duration = round(probe_media_duration(str(dest)), 3)

    return {
        "filename": unique_name,
        "original_name": file.filename,
        "path": str(dest),
        "size_bytes": len(content),
        "duration_sec": duration,
    }


@router.get("/list/{project_id}")
def list_project_assets(project_id: str) -> List[Dict[str, Any]]:
    assets_dir = get_project_dirs(project_id)["assets"]
    items: List[Dict[str, Any]] = []
    for p in sorted(assets_dir.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if p.is_file():
            items.append(
                {
                    "filename": p.name,
                    "path": str(p),
                    "size_bytes": p.stat().st_size,
                }
            )
    return items


@router.get("/file")
def serve_workspace_file(path: str = Query(...)) -> FileResponse:
    target = Path(path).resolve()
    workspace_root = WORKSPACE_DIR.resolve()
    if not str(target).startswith(str(workspace_root)):
        raise HTTPException(status_code=403, detail="Akses file di luar folder studio tidak diizinkan.")
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="File tidak ditemukan di penyimpanan lokal.")
    return FileResponse(str(target), headers={"Cache-Control": "public, max-age=3600"})


@router.post("/open-folder")
def open_local_folder(payload: Dict[str, str]) -> Dict[str, Any]:
    raw_path = payload.get("path", "")
    target = Path(raw_path).resolve()
    workspace_root = WORKSPACE_DIR.resolve()
    if not str(target).startswith(str(workspace_root)):
        raise HTTPException(status_code=403, detail="Folder di luar ruang kerja studio tidak dapat dibuka.")

    folder = target.parent if target.is_file() else target
    if not folder.exists():
        raise HTTPException(status_code=404, detail="Folder hasil belum tersedia.")

    system = platform.system().lower()
    try:
        if system == "darwin":
            subprocess.Popen(["open", str(folder)])
        elif system == "windows":
            os.startfile(str(folder))  # type: ignore[attr-defined]
        else:
            subprocess.Popen(["xdg-open", str(folder)])
        return {"opened": True, "folder": str(folder)}
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Tidak dapat membuka folder otomatis. Anda dapat membukanya manual di: {folder} ({exc})",
        )
