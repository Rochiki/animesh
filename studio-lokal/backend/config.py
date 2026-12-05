from __future__ import annotations

import os
from pathlib import Path
from typing import Dict
from dotenv import load_dotenv, set_key

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
WORKSPACE_DIR = ROOT_DIR / "workspace"
PROJECTS_DIR = WORKSPACE_DIR / "projects"
BRAND_KITS_DIR = WORKSPACE_DIR / "brand_kits"
CHARACTERS_DIR = WORKSPACE_DIR / "characters"
TEMPLATES_DIR = WORKSPACE_DIR / "templates"
DB_PATH = WORKSPACE_DIR / "studio.db"
ENV_PATH = ROOT_DIR / ".env"

# Pastikan semua direktori workspace selalu tersedia
for _dir in (WORKSPACE_DIR, PROJECTS_DIR, BRAND_KITS_DIR, CHARACTERS_DIR, TEMPLATES_DIR):
    _dir.mkdir(parents=True, exist_ok=True)

if ENV_PATH.exists():
    load_dotenv(ENV_PATH)


def get_project_dirs(project_id: str) -> Dict[str, Path]:
    base = PROJECTS_DIR / project_id
    assets = base / "assets"
    renders = base / "renders"
    temp = base / "temp"
    for d in (base, assets, renders, temp):
        d.mkdir(parents=True, exist_ok=True)
    return {"base": base, "assets": assets, "renders": renders, "temp": temp}


def get_env(key: str, default: str = "") -> str:
    if ENV_PATH.exists():
        load_dotenv(ENV_PATH, override=True)
    return os.getenv(key, default)


ALLOWED_SETTING_KEYS = {
    "TTS_PROVIDER",
    "TTS_DEFAULT_VOICE_MALE",
    "TTS_DEFAULT_VOICE_FEMALE",
    "ELEVENLABS_API_KEY",
    "COQUI_XTTS_URL",
    "WHISPER_PROVIDER",
    "WHISPER_MODEL_SIZE",
    "DIARIZATION_PROVIDER",
    "HUGGINGFACE_TOKEN",
    "LIPSYNC_PROVIDER",
    "LIPSYNC_API_URL",
    "VIDEO_GEN_PROVIDER",
    "COMFYUI_API_URL",
    "KLING_API_KEY",
    "RUNWAY_API_KEY",
    "LUMA_API_KEY",
    "FFMPEG_PATH",
    "DEFAULT_RESOLUTION",
    "DEFAULT_FPS",
}


def get_all_settings() -> Dict[str, str]:
    if ENV_PATH.exists():
        load_dotenv(ENV_PATH, override=True)
    return {k: os.getenv(k, "") for k in sorted(ALLOWED_SETTING_KEYS)}


def update_settings(updates: Dict[str, str]) -> Dict[str, str]:
    if not ENV_PATH.exists():
        ENV_PATH.touch()
    for key, value in updates.items():
        if key in ALLOWED_SETTING_KEYS:
            set_key(str(ENV_PATH), key, str(value))
            os.environ[key] = str(value)
    return get_all_settings()
