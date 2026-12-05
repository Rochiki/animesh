from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Any, Dict

from config import CHARACTERS_DIR, DB_PATH, TEMPLATES_DIR
from utils.asset_generator import ensure_default_assets


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    ensure_default_assets()
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS brand_kits (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            logo_path TEXT DEFAULT '',
            logo_position TEXT DEFAULT 'top-right',
            logo_opacity REAL DEFAULT 0.85,
            primary_color TEXT DEFAULT '#6366F1',
            secondary_color TEXT DEFAULT '#F59E0B',
            font_family TEXT DEFAULT 'Arial',
            intro_path TEXT DEFAULT '',
            outro_path TEXT DEFAULT '',
            is_default INTEGER DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS characters (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT DEFAULT 'Host',
            style TEXT DEFAULT 'realistic',
            description TEXT DEFAULT '',
            image_path TEXT DEFAULT '',
            voice_provider TEXT DEFAULT 'edge_tts',
            voice_id TEXT DEFAULT 'id-ID-ArdiNeural',
            is_default INTEGER DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            mode TEXT NOT NULL,
            description TEXT DEFAULT '',
            thumbnail_path TEXT DEFAULT '',
            config_json TEXT DEFAULT '{}',
            is_builtin INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            mode TEXT NOT NULL,
            template_id TEXT DEFAULT '',
            brand_kit_id TEXT DEFAULT '',
            aspect_ratio TEXT DEFAULT '16:9',
            resolution TEXT DEFAULT '1080p',
            config_json TEXT DEFAULT '{}',
            status TEXT DEFAULT 'draft',
            last_render_path TEXT DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS scenes (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            order_index INTEGER NOT NULL DEFAULT 0,
            title TEXT DEFAULT '',
            script_text TEXT DEFAULT '',
            speaker_id TEXT DEFAULT 'SPEAKER_1',
            character_id TEXT DEFAULT '',
            background_asset TEXT DEFAULT '',
            camera_preset TEXT DEFAULT 'wide',
            visual_style TEXT DEFAULT 'cinematic',
            duration_sec REAL DEFAULT 4.0,
            start_sec REAL DEFAULT 0.0,
            end_sec REAL DEFAULT 4.0,
            audio_path TEXT DEFAULT '',
            video_path TEXT DEFAULT '',
            metadata_json TEXT DEFAULT '{}',
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS render_jobs (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'queued',
            progress INTEGER NOT NULL DEFAULT 0,
            stage_message TEXT DEFAULT 'Menyiapkan proyek...',
            output_path TEXT DEFAULT '',
            error_message TEXT DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        );
        """
    )

    _seed_defaults(cur)
    conn.commit()
    conn.close()


def _seed_defaults(cur: sqlite3.Cursor) -> None:
    now = utc_now()

    # Default Brand Kit
    cur.execute("SELECT COUNT(*) FROM brand_kits")
    if cur.fetchone()[0] == 0:
        cur.execute(
            """
            INSERT INTO brand_kits (
                id, name, logo_path, logo_position, logo_opacity,
                primary_color, secondary_color, font_family,
                intro_path, outro_path, is_default, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "brand-default",
                "Identitas Studio Bawaan",
                "",
                "top-right",
                0.85,
                "#6366F1",
                "#F59E0B",
                "Arial",
                "",
                "",
                1,
                now,
            ),
        )

    # Default Characters
    cur.execute("SELECT COUNT(*) FROM characters")
    if cur.fetchone()[0] == 0:
        default_chars = [
            (
                "char-raka",
                "Raka",
                "Pembawa Acara 1",
                "realistic",
                "Pria Indonesia usia 28 tahun, ramah, berkemeja kasual biru, cocok untuk podcast dan diskusi santai.",
                str(CHARACTERS_DIR / "host_raka.png"),
                "edge_tts",
                "id-ID-ArdiNeural",
                1,
                now,
            ),
            (
                "char-nadia",
                "Nadia",
                "Pembawa Acara 2",
                "realistic",
                "Wanita Indonesia usia 26 tahun, ekspresif dan komunikatif, cocok untuk rekan podcast dan narator.",
                str(CHARACTERS_DIR / "host_nadia.png"),
                "edge_tts",
                "id-ID-GadisNeural",
                1,
                now,
            ),
            (
                "char-bima",
                "Bima",
                "Presenter Bisnis",
                "realistic",
                "Presenter profesional rapi dengan gaya penyampaian berita, profil perusahaan, dan materi edukasi.",
                str(CHARACTERS_DIR / "presenter_bima.png"),
                "edge_tts",
                "id-ID-ArdiNeural",
                1,
                now,
            ),
            (
                "char-kira",
                "Kira",
                "Tokoh Animasi 3D",
                "3d",
                "Karakter animasi 3D bergaya Pixar dengan jaket ungu futuristik untuk cerita dongeng dan film pendek.",
                str(CHARACTERS_DIR / "karakter_kira.png"),
                "edge_tts",
                "id-ID-GadisNeural",
                1,
                now,
            ),
        ]
        cur.executemany(
            """
            INSERT INTO characters (
                id, name, role, style, description, image_path,
                voice_provider, voice_id, is_default, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            default_chars,
        )

    # 4 Built-in Commercial Templates
    cur.execute("SELECT COUNT(*) FROM templates")
    if cur.fetchone()[0] == 0:
        templates = [
            (
                "tpl-podcast-kayu",
                "Template Podcast Meja Kayu",
                "podcast",
                "Studio podcast hangat lengkap dengan meja kayu, 2 mikrofon, pindah kamera otomatis, dan subtitle dua warna.",
                str(TEMPLATES_DIR / "studio_podcast_kayu.png"),
                json.dumps(
                    {
                        "studio_bg": str(TEMPLATES_DIR / "studio_podcast_kayu.png"),
                        "host_a_id": "char-raka",
                        "host_b_id": "char-nadia",
                        "auto_multicam": True,
                        "subtitle_enabled": True,
                        "subtitle_style": "podcast_dual",
                        "speaker1_color": "#38BDF8",
                        "speaker2_color": "#F472B6",
                        "auto_ducking": True,
                        "audio_normalize": True,
                    }
                ),
                1,
            ),
            (
                "tpl-presenter-berita",
                "Template Berita & Presenter",
                "presenter",
                "Tampilan presenter profesional dengan panel slide presentasi untuk iklan, kursus, atau profil perusahaan.",
                str(TEMPLATES_DIR / "studio_presenter_berita.png"),
                json.dumps(
                    {
                        "studio_bg": str(TEMPLATES_DIR / "studio_presenter_berita.png"),
                        "presenter_id": "char-bima",
                        "layout": "split_screen",
                        "subtitle_enabled": True,
                        "subtitle_style": "clean_news",
                        "auto_ducking": True,
                        "audio_normalize": True,
                    }
                ),
                1,
            ),
            (
                "tpl-film-animasi",
                "Template Cerita Animasi",
                "film",
                "Storyboard film pendek bergaya animasi 3D dengan kunci konsistensi karakter dan gerakan kamera sinematik.",
                str(TEMPLATES_DIR / "studio_film_animasi.png"),
                json.dumps(
                    {
                        "studio_bg": str(TEMPLATES_DIR / "studio_film_animasi.png"),
                        "main_character_id": "char-kira",
                        "visual_style": "pixar_3d",
                        "default_camera": "zoom_pelan",
                        "subtitle_enabled": True,
                        "subtitle_style": "cinema",
                        "auto_ducking": True,
                        "audio_normalize": True,
                    }
                ),
                1,
            ),
            (
                "tpl-klip-tiktok",
                "Template Konten TikTok & Reels",
                "clipper",
                "Format vertikal 9:16 otomatis mengunci wajah pembicara dengan subtitle karaoke warna-warni yang mencolok.",
                str(TEMPLATES_DIR / "studio_klip_tiktok.png"),
                json.dumps(
                    {
                        "studio_bg": str(TEMPLATES_DIR / "studio_klip_tiktok.png"),
                        "aspect_ratio": "9:16",
                        "smart_crop": True,
                        "subtitle_enabled": True,
                        "subtitle_style": "karaoke_viral",
                        "highlight_color": "#FACC15",
                        "auto_ducking": True,
                        "audio_normalize": True,
                    }
                ),
                1,
            ),
        ]
        cur.executemany(
            """
            INSERT INTO templates (
                id, name, mode, description, thumbnail_path, config_json, is_builtin
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            templates,
        )


def row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    for key in ("config_json", "metadata_json"):
        if key in d and isinstance(d[key], str):
            try:
                d[key.replace("_json", "")] = json.loads(d[key])
            except Exception:
                d[key.replace("_json", "")] = {}
    return d
