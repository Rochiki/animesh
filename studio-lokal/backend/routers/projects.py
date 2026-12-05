from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from config import get_project_dirs
from database import get_connection, row_to_dict, utc_now
from schemas import ProjectCreate, ProjectUpdate, ScenesBulkUpdate

router = APIRouter(prefix="/api", tags=["projects"])


@router.get("/templates")
def list_templates() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM templates ORDER BY is_builtin DESC, name ASC").fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.get("/projects")
def list_projects() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM projects ORDER BY updated_at DESC").fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.post("/projects")
def create_project(payload: ProjectCreate) -> Dict[str, Any]:
    conn = get_connection()
    cur = conn.cursor()

    merged_config: Dict[str, Any] = {}
    aspect_ratio = payload.aspect_ratio

    if payload.template_id:
        tpl = cur.execute("SELECT * FROM templates WHERE id = ?", (payload.template_id,)).fetchone()
        if tpl:
            try:
                merged_config.update(json.loads(tpl["config_json"]))
            except Exception:
                pass
            if merged_config.get("aspect_ratio"):
                aspect_ratio = merged_config["aspect_ratio"]

    if payload.mode == "clipper" and not payload.aspect_ratio:
        aspect_ratio = "9:16"

    merged_config.update(payload.config or {})

    project_id = f"proj_{uuid.uuid4().hex[:10]}"
    now = utc_now()
    get_project_dirs(project_id)

    cur.execute(
        """
        INSERT INTO projects (
            id, name, mode, template_id, brand_kit_id,
            aspect_ratio, resolution, config_json, status,
            last_render_path, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            project_id,
            payload.name.strip(),
            payload.mode,
            payload.template_id,
            payload.brand_kit_id or "brand-default",
            aspect_ratio,
            payload.resolution or "1080p",
            json.dumps(merged_config),
            "draft",
            "",
            now,
            now,
        ),
    )

    # Seed starter scenes so user immediately sees editable content
    starter_scenes = []
    if payload.mode == "podcast":
        starter_scenes = [
            ("Pembukaan Host 1", "Halo semuanya! Selamat datang di podcast hari ini. Kita bakal bahas topik seru banget!", "SPEAKER_1", "host_a", 0.0, 4.5),
            ("Tanggapan Host 2", "Betul banget! Buat kamu yang baru gabung, pastikan tonton sampai selesai ya.", "SPEAKER_2", "host_b", 4.8, 9.2),
        ]
    elif payload.mode == "presenter":
        starter_scenes = [
            ("Slide 1: Perkenalan", "Selamat datang di presentasi kami. Berikut adalah ringkasan solusi terbaik untuk bisnis Anda.", "SPEAKER_1", "statis", 0.0, 5.0),
        ]
    elif payload.mode == "film":
        starter_scenes = [
            ("Adegan 1: Pembuka", "Di balik bukit senja yang tenang, seorang penjelajah muda memulai perjalanan barunya.", "SPEAKER_1", "zoom_pelan", 0.0, 5.0),
            ("Adegan 2: Pertemuan", "Cahaya keemasan menerangi jalan setapak menuju kota masa depan.", "SPEAKER_1", "geser_kiri_kanan", 5.0, 10.0),
        ]

    for idx, (title, text, spk, cam, s_sec, e_sec) in enumerate(starter_scenes):
        cur.execute(
            """
            INSERT INTO scenes (
                id, project_id, order_index, title, script_text, speaker_id,
                camera_preset, duration_sec, start_sec, end_sec
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (f"scn_{uuid.uuid4().hex[:10]}", project_id, idx, title, text, spk, cam, e_sec - s_sec, s_sec, e_sec),
        )

    conn.commit()
    proj_row = cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    scene_rows = cur.execute(
        "SELECT * FROM scenes WHERE project_id = ? ORDER BY order_index ASC", (project_id,)
    ).fetchall()
    conn.close()

    result = row_to_dict(proj_row)
    result["scenes"] = [row_to_dict(s) for s in scene_rows]
    return result


@router.get("/projects/{project_id}")
def get_project(project_id: str) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan.")
    scenes = conn.execute(
        "SELECT * FROM scenes WHERE project_id = ? ORDER BY order_index ASC", (project_id,)
    ).fetchall()
    conn.close()
    result = row_to_dict(row)
    result["scenes"] = [row_to_dict(s) for s in scenes]
    return result


@router.put("/projects/{project_id}")
def update_project(project_id: str, payload: ProjectUpdate) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan.")

    cur_data = row_to_dict(row)
    new_config = dict(cur_data.get("config") or {})
    if payload.config is not None:
        new_config.update(payload.config)

    conn.execute(
        """
        UPDATE projects SET
            name = ?, brand_kit_id = ?, aspect_ratio = ?, resolution = ?,
            config_json = ?, status = ?, updated_at = ?
        WHERE id = ?
        """,
        (
            payload.name if payload.name is not None else row["name"],
            payload.brand_kit_id if payload.brand_kit_id is not None else row["brand_kit_id"],
            payload.aspect_ratio if payload.aspect_ratio is not None else row["aspect_ratio"],
            payload.resolution if payload.resolution is not None else row["resolution"],
            json.dumps(new_config),
            payload.status if payload.status is not None else row["status"],
            utc_now(),
            project_id,
        ),
    )
    conn.commit()
    conn.close()
    return get_project(project_id)


@router.put("/projects/{project_id}/scenes")
def replace_project_scenes(project_id: str, payload: ScenesBulkUpdate) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan.")

    conn.execute("DELETE FROM scenes WHERE project_id = ?", (project_id,))
    for idx, sc in enumerate(payload.scenes):
        sc_id = sc.id or f"scn_{uuid.uuid4().hex[:10]}"
        conn.execute(
            """
            INSERT INTO scenes (
                id, project_id, order_index, title, script_text, speaker_id,
                character_id, background_asset, camera_preset, visual_style,
                duration_sec, start_sec, end_sec, audio_path, video_path, metadata_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sc_id,
                project_id,
                idx,
                sc.title,
                sc.script_text,
                sc.speaker_id,
                sc.character_id,
                sc.background_asset,
                sc.camera_preset,
                sc.visual_style,
                sc.duration_sec,
                sc.start_sec,
                sc.end_sec,
                sc.audio_path,
                sc.video_path,
                json.dumps(sc.metadata or {}),
            ),
        )
    conn.execute("UPDATE projects SET updated_at = ? WHERE id = ?", (utc_now(), project_id))
    conn.commit()
    conn.close()
    return get_project(project_id)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str) -> Dict[str, Any]:
    conn = get_connection()
    cur = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan.")
    return {"deleted": True, "id": project_id}
