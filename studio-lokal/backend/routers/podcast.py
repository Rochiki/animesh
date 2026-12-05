from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from config import WORKSPACE_DIR, get_project_dirs
from database import get_connection, utc_now
from engines.podcast_audio_engine import podcast_audio_engine
from engines.tts_engine import tts_engine
from schemas import PodcastAnalyzeRequest, PodcastScriptRequest, TTSRequest

router = APIRouter(prefix="/api/podcast", tags=["podcast"])


@router.post("/analyze")
def analyze_podcast_audio(payload: PodcastAnalyzeRequest) -> Dict[str, Any]:
    """
    Analyze uploaded podcast/NotebookLM audio:
    - Separates Speaker 1 & Speaker 2
    - Generates transcript & multi-cam shot plan
    - Saves segments into the project's scenes table and updates project config
    """
    audio_path = Path(payload.audio_path)
    if not audio_path.exists():
        raise HTTPException(
            status_code=404,
            detail="File audio podcast tidak ditemukan. Silakan unggah ulang file audio Anda.",
        )

    try:
        result = podcast_audio_engine.analyze_audio(str(audio_path), language=payload.language)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Gagal memproses rekaman audio podcast. Pastikan format file valid (.mp3/.wav). ({exc})",
        )

    conn = get_connection()
    proj = conn.execute("SELECT * FROM projects WHERE id = ?", (payload.project_id,)).fetchone()
    if proj:
        cfg = json.loads(proj["config_json"] or "{}")
        cfg["podcast_audio_path"] = str(audio_path)
        cfg["podcast_shots"] = result["shots"]
        conn.execute(
            "UPDATE projects SET config_json = ?, updated_at = ? WHERE id = ?",
            (json.dumps(cfg), utc_now(), payload.project_id),
        )
        conn.execute("DELETE FROM scenes WHERE project_id = ?", (payload.project_id,))
        for idx, seg in enumerate(result["segments"]):
            cam = "host_a" if seg["speaker"] == "SPEAKER_1" else "host_b"
            conn.execute(
                """
                INSERT INTO scenes (
                    id, project_id, order_index, title, script_text, speaker_id,
                    camera_preset, duration_sec, start_sec, end_sec
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"scn_{uuid.uuid4().hex[:10]}",
                    payload.project_id,
                    idx,
                    f"Segmen {idx + 1}",
                    seg.get("text", ""),
                    seg.get("speaker", "SPEAKER_1"),
                    cam,
                    float(seg.get("duration", 2.0)),
                    float(seg.get("start", 0.0)),
                    float(seg.get("end", 2.0)),
                ),
            )
        conn.commit()
    conn.close()
    return result


@router.post("/synthesize-script")
async def synthesize_podcast_script(payload: PodcastScriptRequest) -> Dict[str, Any]:
    """Generate 2-person podcast dialogue audio from typed script lines using TTS."""
    dirs = get_project_dirs(payload.project_id)
    lines = [{"speaker": l.speaker, "text": l.text} for l in payload.lines]
    result = await tts_engine.synthesize_dialogue(
        lines=lines,
        host_a_voice=payload.host_a_voice,
        host_b_voice=payload.host_b_voice,
        output_dir=dirs["assets"] / "dialogue",
    )
    shots = podcast_audio_engine.plan_multicam_shots(result["segments"], result["duration_sec"])
    result["shots"] = shots

    conn = get_connection()
    proj = conn.execute("SELECT * FROM projects WHERE id = ?", (payload.project_id,)).fetchone()
    if proj:
        cfg = json.loads(proj["config_json"] or "{}")
        cfg["podcast_audio_path"] = result["master_audio_path"]
        cfg["podcast_shots"] = shots
        conn.execute(
            "UPDATE projects SET config_json = ?, updated_at = ? WHERE id = ?",
            (json.dumps(cfg), utc_now(), payload.project_id),
        )
        conn.execute("DELETE FROM scenes WHERE project_id = ?", (payload.project_id,))
        for idx, seg in enumerate(result["segments"]):
            cam = "host_a" if seg["speaker"] == "SPEAKER_1" else "host_b"
            conn.execute(
                """
                INSERT INTO scenes (
                    id, project_id, order_index, title, script_text, speaker_id,
                    camera_preset, duration_sec, start_sec, end_sec, audio_path
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"scn_{uuid.uuid4().hex[:10]}",
                    payload.project_id,
                    idx,
                    f"Dialog {idx + 1}",
                    seg["text"],
                    seg["speaker"],
                    cam,
                    seg["duration"],
                    seg["start"],
                    seg["end"],
                    seg.get("audio_path", ""),
                ),
            )
        conn.commit()
    conn.close()
    return result


@router.post("/tts-preview")
async def tts_preview(payload: TTSRequest) -> Dict[str, Any]:
    out_dir = (
        get_project_dirs(payload.project_id)["assets"]
        if payload.project_id
        else WORKSPACE_DIR / "tts_previews"
    )
    out_path = out_dir / f"suara_{uuid.uuid4().hex[:8]}.mp3"
    saved, dur = await tts_engine.synthesize(
        text=payload.text,
        voice_id=payload.voice_id,
        output_path=out_path,
    )
    return {"audio_path": str(saved), "duration_sec": round(dur, 3)}
