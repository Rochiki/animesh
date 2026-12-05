from __future__ import annotations

from pathlib import Path
from typing import Dict, Optional, Tuple

import httpx
from PIL import Image, ImageDraw, ImageEnhance

from config import get_env


VISUAL_STYLE_PALETTES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int], float]] = {
    "pixar_3d": ((25, 45, 110), (145, 70, 160), 1.18),
    "anime": ((18, 52, 96), (225, 108, 138), 1.25),
    "cinematic": ((16, 20, 28), (58, 44, 38), 1.05),
    "documentary": ((24, 34, 38), (64, 78, 72), 0.95),
}


class VideoGenEngine:
    """
    Modular Scene / Film Visual Generation Engine:
    - Built-in (`builtin_procedural`): generates styled backgrounds & applies visual style grading
      to uploaded scene artwork so Film & Animasi works locally without a GPU.
    - Upgrade adapters (`comfyui`, `kling`, `runway`, `luma`): ready to connect via Pengaturan AI (.env).
    """

    def get_active_provider(self) -> str:
        return get_env("VIDEO_GEN_PROVIDER", "builtin_procedural").strip().lower()

    def build_styled_scene_image(
        self,
        output_path: Path,
        prompt: str,
        visual_style: str = "cinematic",
        source_image: Optional[Path] = None,
        size: Tuple[int, int] = (1920, 1080),
    ) -> Path:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        w, h = size
        top_rgb, bot_rgb, sat = VISUAL_STYLE_PALETTES.get(
            visual_style, VISUAL_STYLE_PALETTES["cinematic"]
        )

        if source_image and source_image.exists():
            img = Image.open(str(source_image)).convert("RGB")
            img = img.resize((w, h), Image.Resampling.LANCZOS)
            img = ImageEnhance.Color(img).enhance(sat)
            img.save(str(output_path), "PNG")
            return output_path

        img = Image.new("RGB", (w, h))
        draw = ImageDraw.Draw(img, "RGBA")
        for y in range(h):
            t = y / max(1, h - 1)
            r = int(top_rgb[0] * (1 - t) + bot_rgb[0] * t)
            g = int(top_rgb[1] * (1 - t) + bot_rgb[1] * t)
            b = int(top_rgb[2] * (1 - t) + bot_rgb[2] * t)
            draw.line([(0, y), (w, y)], fill=(r, g, b))

        # Cinematic light flares & horizon silhouette
        draw.ellipse([w // 4, h // 6, w * 3 // 4, h * 5 // 6], fill=(255, 255, 255, 18))
        draw.polygon(
            [(0, int(h * 0.78)), (int(w * 0.3), int(h * 0.56)), (int(w * 0.65), int(h * 0.78))],
            fill=(15, 23, 42, 140),
        )
        draw.polygon(
            [(int(w * 0.4), int(h * 0.82)), (int(w * 0.75), int(h * 0.52)), (w, int(h * 0.82))],
            fill=(15, 23, 42, 180),
        )
        draw.rectangle([0, int(h * 0.78), w, h], fill=(10, 14, 24, 235))
        img.save(str(output_path), "PNG")
        return output_path

    def get_camera_zoompan_filter(
        self, camera_preset: str, duration_sec: float, width: int, height: int, fps: int = 30
    ) -> str:
        """Return fast FFmpeg filter expression for smooth Ken Burns camera presets."""
        frames = max(1, int(round(duration_sec * fps)))
        preset = (camera_preset or "statis").lower()

        if preset in ("zoom_pelan", "zoom_in"):
            sw, sh = int(width * 1.12), int(height * 1.12)
            return (
                f"scale={sw}:{sh}:flags=fast_bilinear,"
                f"zoompan=z='min(zoom+0.0006,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                f":d={frames}:s={width}x{height}:fps={fps}"
            )
        if preset in ("geser_kiri_kanan", "pan_right"):
            sw, sh = int(width * 1.14), int(height * 1.14)
            return (
                f"scale={sw}:{sh}:flags=fast_bilinear,"
                f"zoompan=z='1.08':x='(iw-iw/zoom)*on/{frames}':y='ih/2-(ih/zoom/2)'"
                f":d={frames}:s={width}x{height}:fps={fps}"
            )
        if preset in ("dramatis", "dramatic"):
            sw, sh = int(width * 1.14), int(height * 1.14)
            return (
                f"scale={sw}:{sh}:flags=fast_bilinear,"
                f"zoompan=z='if(lte(on,1),1.12,max(1.0,zoom-0.0008))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                f":d={frames}:s={width}x{height}:fps={fps}"
            )
        return f"scale={width}:{height}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop={width}:{height},fps={fps}"

    async def generate_external_scene(
        self, prompt: str, visual_style: str, output_video: Path, reference_image: Optional[Path] = None
    ) -> Optional[Path]:
        """Hook for ComfyUI / Kling / Runway / Luma external video generation."""
        provider = self.get_active_provider()
        if provider == "builtin_procedural":
            return None

        if provider == "comfyui":
            api_url = get_env("COMFYUI_API_URL", "http://127.0.0.1:8188").rstrip("/")
            try:
                async with httpx.AsyncClient(timeout=300.0) as client:
                    resp = await client.post(
                        f"{api_url}/api/generate_scene",
                        json={
                            "prompt": f"{visual_style}, {prompt}",
                            "reference_image": str(reference_image) if reference_image else "",
                        },
                    )
                    if resp.status_code == 200 and resp.content:
                        output_video.parent.mkdir(parents=True, exist_ok=True)
                        output_video.write_bytes(resp.content)
                        return output_video
            except Exception:
                return None
        return None


video_gen_engine = VideoGenEngine()
