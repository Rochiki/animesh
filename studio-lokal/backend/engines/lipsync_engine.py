from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Optional

import httpx
from PIL import Image, ImageDraw, ImageFilter

from config import get_env


class LipSyncEngine:
    """
    Modular Lip-Sync & Character Expression Engine:
    - Built-in default (`builtin_ffmpeg`): prepares active-speaker glowing frame & subtle
      speaking/listening visual states so the app renders smooth MP4 videos immediately without GPU.
    - Upgrade adapters (`musetalk`, `liveportrait`, `sadtalker`, `comfyui`): ready to call local
      Python/ComfyUI endpoints configured in Pengaturan AI (.env).
    """

    def get_active_provider(self) -> str:
        return get_env("LIPSYNC_PROVIDER", "builtin_ffmpeg").strip().lower()

    def prepare_character_state_image(
        self,
        source_image: Path,
        output_path: Path,
        is_speaking: bool = True,
        accent_hex: str = "#38BDF8",
        circular: bool = False,
        target_size: tuple[int, int] = (640, 800),
    ) -> Path:
        """
        Render a crisp character sprite for FFmpeg composition:
        - Active speaker gets a warm studio rim highlight & speaking wave badge.
        - Idle listener gets slightly softer studio dimness so focus stays natural.
        - Circular mode creates a Loom-style round presenter portrait with border.
        """
        output_path.parent.mkdir(parents=True, exist_ok=True)
        img = Image.open(str(source_image)).convert("RGBA")

        c = accent_hex.lstrip("#")
        accent_rgb = (
            int(c[0:2], 16) if len(c) == 6 else 56,
            int(c[2:4], 16) if len(c) == 6 else 189,
            int(c[4:6], 16) if len(c) == 6 else 248,
        )

        if circular:
            size = min(target_size[0], target_size[1])
            side = min(img.width, img.height)
            left = (img.width - side) // 2
            top = max(0, (img.height - side) // 4)
            img = img.crop((left, top, left + side, top + side)).resize(
                (size, size), Image.Resampling.LANCZOS
            )
            mask = Image.new("L", (size, size), 0)
            mdraw = ImageDraw.Draw(mask)
            mdraw.ellipse([8, 8, size - 8, size - 8], fill=255)

            out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
            out.paste(img, (0, 0), mask)
            draw = ImageDraw.Draw(out, "RGBA")
            ring_color = accent_rgb + (255 if is_speaking else 150,)
            draw.ellipse([6, 6, size - 6, size - 6], outline=ring_color, width=10)
            out.save(str(output_path), "PNG")
            return output_path

        img = img.resize(target_size, Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", target_size, (0, 0, 0, 0))
        if is_speaking:
            glow = Image.new("RGBA", target_size, (0, 0, 0, 0))
            gdraw = ImageDraw.Draw(glow, "RGBA")
            gdraw.ellipse(
                [40, 40, target_size[0] - 40, target_size[1] - 80],
                fill=accent_rgb + (70,),
            )
            glow = glow.filter(ImageFilter.GaussianBlur(radius=28))
            canvas = Image.alpha_composite(canvas, glow)
            canvas = Image.alpha_composite(canvas, img)

            # Active speaking audio-bar pill
            draw = ImageDraw.Draw(canvas, "RGBA")
            bx = target_size[0] // 2
            by = 44
            draw.rounded_rectangle(
                [bx - 78, by - 22, bx + 78, by + 22],
                radius=20,
                fill=(15, 23, 42, 225),
                outline=accent_rgb + (255,),
                width=3,
            )
            for idx, h in enumerate((12, 22, 16, 26, 14)):
                x = bx - 44 + idx * 22
                draw.rounded_rectangle(
                    [x - 4, by - h // 2, x + 4, by + h // 2],
                    radius=4,
                    fill=accent_rgb + (255,),
                )
        else:
            # Slightly dim idle character while keeping natural presence
            r, g, b, a = img.split()
            r = r.point(lambda p: int(p * 0.86))
            g = g.point(lambda p: int(p * 0.86))
            b = b.point(lambda p: int(p * 0.88))
            dimmed = Image.merge("RGBA", (r, g, b, a))
            canvas = Image.alpha_composite(canvas, dimmed)

        canvas.save(str(output_path), "PNG")
        return output_path

    async def generate_external_lipsync(
        self,
        character_image: Path,
        audio_path: Path,
        output_video: Path,
    ) -> Optional[Path]:
        """
        Adapter hook for MuseTalk / LivePortrait / SadTalker / ComfyUI local HTTP servers.
        Returns output video path if external engine succeeds, otherwise None (falls back to builtin).
        """
        provider = self.get_active_provider()
        if provider == "builtin_ffmpeg":
            return None

        api_url = get_env("LIPSYNC_API_URL", "http://127.0.0.1:8188").rstrip("/")
        try:
            async with httpx.AsyncClient(timeout=300.0) as client:
                with open(character_image, "rb") as img_f, open(audio_path, "rb") as aud_f:
                    resp = await client.post(
                        f"{api_url}/api/lipsync/{provider}",
                        files={
                            "image": (character_image.name, img_f, "image/png"),
                            "audio": (audio_path.name, aud_f, "audio/wav"),
                        },
                    )
                if resp.status_code == 200 and resp.content:
                    output_video.parent.mkdir(parents=True, exist_ok=True)
                    output_video.write_bytes(resp.content)
                    return output_video
        except Exception:
            return None
        return None


lipsync_engine = LipSyncEngine()
