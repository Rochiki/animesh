from __future__ import annotations

from pathlib import Path
from typing import Tuple

from PIL import Image, ImageDraw, ImageFont

from config import CHARACTERS_DIR, TEMPLATES_DIR


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _draw_vertical_gradient(
    img: Image.Image, top_rgb: Tuple[int, int, int], bottom_rgb: Tuple[int, int, int]
) -> None:
    w, h = img.size
    draw = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_rgb[0] * (1 - t) + bottom_rgb[0] * t)
        g = int(top_rgb[1] * (1 - t) + bottom_rgb[1] * t)
        b = int(top_rgb[2] * (1 - t) + bottom_rgb[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))


def _create_podcast_studio_bg(path: Path) -> None:
    if path.exists():
        return
    w, h = 1920, 1080
    img = Image.new("RGB", (w, h))
    _draw_vertical_gradient(img, (22, 18, 34), (48, 32, 52))
    draw = ImageDraw.Draw(img, "RGBA")

    # Warm acoustic wall slats
    for x in range(60, w - 60, 48):
        draw.rectangle([x, 60, x + 16, 740], fill=(255, 185, 110, 18))

    # Neon podcast glow accent
    draw.ellipse([w // 2 - 260, 110, w // 2 + 260, 390], fill=(245, 158, 11, 28))
    draw.rounded_rectangle([w // 2 - 210, 165, w // 2 + 210, 255], radius=24, outline=(251, 191, 36, 170), width=4)
    font = _load_font(44)
    draw.text((w // 2 - 145, 185), "ON AIR STUDIO", fill=(254, 243, 199, 230), font=font)

    # Wooden studio desk
    draw.rectangle([0, 760, w, h], fill=(78, 46, 28, 255))
    draw.rectangle([0, 760, w, 782], fill=(138, 86, 48, 255))

    # Two studio microphones on desk
    for mx in (520, 1400):
        draw.rectangle([mx - 10, 680, mx + 10, 775], fill=(32, 34, 42, 255))
        draw.rounded_rectangle([mx - 36, 595, mx + 36, 690], radius=28, fill=(52, 56, 68, 255), outline=(148, 163, 184, 255), width=3)
        for gy in range(615, 675, 12):
            draw.line([(mx - 22, gy), (mx + 22, gy)], fill=(148, 163, 184, 160), width=2)

    img.save(path, "PNG")


def _create_presenter_studio_bg(path: Path) -> None:
    if path.exists():
        return
    w, h = 1920, 1080
    img = Image.new("RGB", (w, h))
    _draw_vertical_gradient(img, (15, 23, 42), (30, 58, 138))
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle geometric broadcast rings
    draw.ellipse([-120, -120, 760, 760], outline=(96, 165, 250, 45), width=4)
    draw.ellipse([1280, 320, 2120, 1160], outline=(56, 189, 248, 45), width=4)

    # Glass presentation panel
    draw.rounded_rectangle([90, 90, 1260, 920], radius=32, fill=(255, 255, 255, 18), outline=(147, 197, 253, 85), width=3)
    draw.rectangle([0, 975, w, h], fill=(15, 23, 42, 220))
    draw.rectangle([0, 975, w, 982], fill=(56, 189, 248, 255))

    img.save(path, "PNG")


def _create_film_scene_bg(path: Path) -> None:
    if path.exists():
        return
    w, h = 1920, 1080
    img = Image.new("RGB", (w, h))
    _draw_vertical_gradient(img, (18, 28, 64), (112, 58, 118))
    draw = ImageDraw.Draw(img, "RGBA")

    # Stylized twilight mountains & moon
    draw.ellipse([1420, 120, 1660, 360], fill=(254, 240, 138, 220))
    draw.polygon([(0, 820), (420, 480), (880, 820)], fill=(30, 27, 75, 240))
    draw.polygon([(520, 880), (1080, 430), (1620, 880)], fill=(49, 46, 129, 240))
    draw.polygon([(1180, 900), (1680, 520), (1920, 860)], fill=(30, 27, 75, 250))
    draw.rectangle([0, 820, w, h], fill=(17, 24, 39, 255))

    img.save(path, "PNG")


def _create_viral_clip_bg(path: Path) -> None:
    if path.exists():
        return
    w, h = 1080, 1920
    img = Image.new("RGB", (w, h))
    _draw_vertical_gradient(img, (24, 24, 27), (88, 28, 135))
    draw = ImageDraw.Draw(img, "RGBA")
    draw.ellipse([120, 220, 960, 1060], fill=(236, 72, 153, 35))
    draw.rounded_rectangle([60, 120, 1020, 1800], radius=48, outline=(255, 255, 255, 35), width=4)
    img.save(path, "PNG")


def _create_character_avatar(
    path: Path,
    name: str,
    accent: Tuple[int, int, int],
    skin: Tuple[int, int, int],
    hair: Tuple[int, int, int],
    shirt: Tuple[int, int, int],
) -> None:
    if path.exists():
        return
    w, h = 720, 900
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")

    # Soft studio halo behind character
    draw.ellipse([70, 60, 650, 640], fill=(accent[0], accent[1], accent[2], 55))

    # Shoulders / torso
    draw.rounded_rectangle([120, 520, 600, 920], radius=160, fill=shirt + (255,))
    # Collar / jacket highlight
    draw.polygon([(295, 520), (360, 650), (425, 520)], fill=(248, 250, 252, 230))

    # Neck
    draw.rounded_rectangle([305, 445, 415, 560], radius=30, fill=skin + (255,))

    # Hair back
    draw.ellipse([205, 130, 515, 445], fill=hair + (255,))

    # Head
    draw.ellipse([225, 175, 495, 485], fill=skin + (255,))

    # Hair front
    draw.pieslice([215, 135, 505, 345], start=180, end=360, fill=hair + (255,))

    # Eyes
    for ex in (300, 420):
        draw.ellipse([ex - 18, 295, ex + 18, 331], fill=(24, 24, 27, 255))
        draw.ellipse([ex - 7, 302, ex + 3, 312], fill=(255, 255, 255, 255))

    # Friendly smile
    draw.arc([312, 365, 408, 425], start=15, end=165, fill=(120, 53, 53, 255), width=7)

    # Name badge at bottom
    draw.rounded_rectangle([180, 790, 540, 860], radius=24, fill=(15, 23, 42, 220), outline=accent + (255,), width=3)
    font = _load_font(34)
    bbox = draw.textbbox((0, 0), name, font=font)
    tw = bbox[2] - bbox[0]
    draw.text(((w - tw) // 2, 805), name, fill=(255, 255, 255, 255), font=font)

    img.save(path, "PNG")


def ensure_default_assets() -> None:
    """Create built-in studio backgrounds and character avatars if missing."""
    _create_podcast_studio_bg(TEMPLATES_DIR / "studio_podcast_kayu.png")
    _create_presenter_studio_bg(TEMPLATES_DIR / "studio_presenter_berita.png")
    _create_film_scene_bg(TEMPLATES_DIR / "studio_film_animasi.png")
    _create_viral_clip_bg(TEMPLATES_DIR / "studio_klip_tiktok.png")

    _create_character_avatar(
        CHARACTERS_DIR / "host_raka.png",
        "Raka (Host 1)",
        accent=(56, 189, 248),
        skin=(235, 190, 155),
        hair=(30, 30, 38),
        shirt=(30, 64, 175),
    )
    _create_character_avatar(
        CHARACTERS_DIR / "host_nadia.png",
        "Nadia (Host 2)",
        accent=(244, 114, 182),
        skin=(242, 202, 172),
        hair=(58, 35, 28),
        shirt=(157, 23, 77),
    )
    _create_character_avatar(
        CHARACTERS_DIR / "presenter_bima.png",
        "Bima (Presenter)",
        accent=(16, 185, 129),
        skin=(224, 176, 140),
        hair=(24, 24, 27),
        shirt=(15, 118, 110),
    )
    _create_character_avatar(
        CHARACTERS_DIR / "karakter_kira.png",
        "Kira (Animasi)",
        accent=(168, 85, 247),
        skin=(248, 214, 190),
        hair=(88, 28, 135),
        shirt=(109, 40, 217),
    )
