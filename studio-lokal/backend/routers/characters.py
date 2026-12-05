from __future__ import annotations

import uuid
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from database import get_connection, row_to_dict, utc_now
from engines.tts_engine import tts_engine
from schemas import CharacterCreate, CharacterUpdate

router = APIRouter(prefix="/api/characters", tags=["characters"])


@router.get("/voices")
def list_voices() -> List[Dict[str, str]]:
    return tts_engine.list_voices()


@router.get("")
def list_characters() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM characters ORDER BY is_default DESC, created_at DESC").fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.post("")
def create_character(payload: CharacterCreate) -> Dict[str, Any]:
    conn = get_connection()
    char_id = f"char_{uuid.uuid4().hex[:8]}"
    conn.execute(
        """
        INSERT INTO characters (
            id, name, role, style, description, image_path,
            voice_provider, voice_id, is_default, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            char_id,
            payload.name.strip(),
            payload.role,
            payload.style,
            payload.description,
            payload.image_path,
            payload.voice_provider,
            payload.voice_id,
            0,
            utc_now(),
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM characters WHERE id = ?", (char_id,)).fetchone()
    conn.close()
    return row_to_dict(row)


@router.put("/{char_id}")
def update_character(char_id: str, payload: CharacterUpdate) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM characters WHERE id = ?", (char_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Karakter tidak ditemukan.")
    conn.execute(
        """
        UPDATE characters SET
            name = ?, role = ?, style = ?, description = ?,
            image_path = ?, voice_provider = ?, voice_id = ?
        WHERE id = ?
        """,
        (
            payload.name if payload.name is not None else row["name"],
            payload.role if payload.role is not None else row["role"],
            payload.style if payload.style is not None else row["style"],
            payload.description if payload.description is not None else row["description"],
            payload.image_path if payload.image_path is not None else row["image_path"],
            payload.voice_provider if payload.voice_provider is not None else row["voice_provider"],
            payload.voice_id if payload.voice_id is not None else row["voice_id"],
            char_id,
        ),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM characters WHERE id = ?", (char_id,)).fetchone()
    conn.close()
    return row_to_dict(updated)


@router.delete("/{char_id}")
def delete_character(char_id: str) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT is_default FROM characters WHERE id = ?", (char_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Karakter tidak ditemukan.")
    if row["is_default"]:
        conn.close()
        raise HTTPException(status_code=400, detail="Karakter bawaan studio tidak dapat dihapus.")
    conn.execute("DELETE FROM characters WHERE id = ?", (char_id,))
    conn.commit()
    conn.close()
    return {"deleted": True, "id": char_id}
