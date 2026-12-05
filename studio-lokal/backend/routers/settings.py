from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter

from config import WORKSPACE_DIR, get_all_settings, update_settings
from schemas import SettingsUpdate
from utils.ffmpeg_utils import check_ffmpeg_health

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def read_settings() -> Dict[str, Any]:
    return {
        "settings": get_all_settings(),
        "workspace_dir": str(WORKSPACE_DIR),
        "system": {
            "video_engine": check_ffmpeg_health(),
        },
    }


@router.put("")
def save_settings(payload: SettingsUpdate) -> Dict[str, Any]:
    updated = update_settings(payload.settings)
    return {
        "saved": True,
        "message": "Pengaturan mesin AI berhasil disimpan.",
        "settings": updated,
    }
