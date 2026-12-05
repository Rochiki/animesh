from __future__ import annotations

import uuid
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from database import get_connection, row_to_dict, utc_now
from schemas import BrandKitCreate, BrandKitUpdate

router = APIRouter(prefix="/api/brand-kits", tags=["brand-kits"])


@router.get("")
def list_brand_kits() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM brand_kits ORDER BY is_default DESC, created_at DESC").fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.post("")
def create_brand_kit(payload: BrandKitCreate) -> Dict[str, Any]:
    conn = get_connection()
    kit_id = f"brand_{uuid.uuid4().hex[:8]}"
    if payload.is_default:
        conn.execute("UPDATE brand_kits SET is_default = 0")
    conn.execute(
        """
        INSERT INTO brand_kits (
            id, name, logo_path, logo_position, logo_opacity,
            primary_color, secondary_color, font_family,
            intro_path, outro_path, is_default, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            kit_id,
            payload.name.strip(),
            payload.logo_path,
            payload.logo_position,
            payload.logo_opacity,
            payload.primary_color,
            payload.secondary_color,
            payload.font_family,
            payload.intro_path,
            payload.outro_path,
            1 if payload.is_default else 0,
            utc_now(),
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM brand_kits WHERE id = ?", (kit_id,)).fetchone()
    conn.close()
    return row_to_dict(row)


@router.put("/{kit_id}")
def update_brand_kit(kit_id: str, payload: BrandKitUpdate) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM brand_kits WHERE id = ?", (kit_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Brand Kit tidak ditemukan.")

    if payload.is_default:
        conn.execute("UPDATE brand_kits SET is_default = 0")

    conn.execute(
        """
        UPDATE brand_kits SET
            name = ?, logo_path = ?, logo_position = ?, logo_opacity = ?,
            primary_color = ?, secondary_color = ?, font_family = ?,
            intro_path = ?, outro_path = ?, is_default = ?
        WHERE id = ?
        """,
        (
            payload.name if payload.name is not None else row["name"],
            payload.logo_path if payload.logo_path is not None else row["logo_path"],
            payload.logo_position if payload.logo_position is not None else row["logo_position"],
            payload.logo_opacity if payload.logo_opacity is not None else row["logo_opacity"],
            payload.primary_color if payload.primary_color is not None else row["primary_color"],
            payload.secondary_color if payload.secondary_color is not None else row["secondary_color"],
            payload.font_family if payload.font_family is not None else row["font_family"],
            payload.intro_path if payload.intro_path is not None else row["intro_path"],
            payload.outro_path if payload.outro_path is not None else row["outro_path"],
            (1 if payload.is_default else 0) if payload.is_default is not None else row["is_default"],
            kit_id,
        ),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM brand_kits WHERE id = ?", (kit_id,)).fetchone()
    conn.close()
    return row_to_dict(updated)


@router.delete("/{kit_id}")
def delete_brand_kit(kit_id: str) -> Dict[str, Any]:
    if kit_id == "brand-default":
        raise HTTPException(status_code=400, detail="Identitas bawaan tidak dapat dihapus.")
    conn = get_connection()
    cur = conn.execute("DELETE FROM brand_kits WHERE id = ?", (kit_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Brand Kit tidak ditemukan.")
    return {"deleted": True, "id": kit_id}
