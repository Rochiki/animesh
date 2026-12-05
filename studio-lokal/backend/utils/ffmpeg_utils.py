from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from config import get_env


def get_ffmpeg_path() -> str:
    """Resolve executable path for ffmpeg: .env -> system PATH -> imageio-ffmpeg."""
    env_path = get_env("FFMPEG_PATH", "").strip()
    if env_path and Path(env_path).exists():
        return env_path

    for candidate in ("ffmpeg", "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"):
        found = shutil.which(candidate)
        if found:
            return found

    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        pass

    raise RuntimeError(
        "Program pengolah video belum terpasang di komputer Anda. "
        "Silakan pasang FFmpeg atau jalankan ulang instalasi dependensi."
    )


def get_ffprobe_path() -> Optional[str]:
    for candidate in ("ffprobe", "/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe"):
        found = shutil.which(candidate)
        if found:
            return found
    return None


def probe_media_duration(file_path: str) -> float:
    """Return duration in seconds using ffprobe, pydub, or ffmpeg stderr fallback."""
    path = Path(file_path)
    if not path.exists():
        return 0.0

    ffprobe = get_ffprobe_path()
    if ffprobe:
        try:
            res = subprocess.run(
                [
                    ffprobe,
                    "-v",
                    "quiet",
                    "-print_format",
                    "json",
                    "-show_format",
                    str(path),
                ],
                capture_output=True,
                text=True,
                timeout=15,
            )
            if res.returncode == 0 and res.stdout:
                data = json.loads(res.stdout)
                dur = data.get("format", {}).get("duration")
                if dur:
                    return float(dur)
        except Exception:
            pass

    # Fallback via ffmpeg -i stderr parsing (fast, no ffprobe required)
    try:
        ffmpeg = get_ffmpeg_path()
        res = subprocess.run(
            [ffmpeg, "-i", str(path)],
            capture_output=True,
            text=True,
            timeout=15,
        )
        for line in res.stderr.splitlines():
            if "Duration:" in line:
                part = line.split("Duration:")[1].split(",")[0].strip()
                h, m, s = part.split(":")
                return int(h) * 3600 + int(m) * 60 + float(s)
    except Exception:
        pass

    return 0.0


def probe_video_dimensions(file_path: str) -> Tuple[int, int]:
    """Return (width, height) of a video or image."""
    path = Path(file_path)
    if not path.exists():
        return (1920, 1080)

    ffprobe = get_ffprobe_path()
    if ffprobe:
        try:
            res = subprocess.run(
                [
                    ffprobe,
                    "-v",
                    "quiet",
                    "-select_streams",
                    "v:0",
                    "-show_entries",
                    "stream=width,height",
                    "-of",
                    "json",
                    str(path),
                ],
                capture_output=True,
                text=True,
                timeout=15,
            )
            if res.returncode == 0 and res.stdout:
                streams = json.loads(res.stdout).get("streams", [])
                if streams:
                    return (int(streams[0]["width"]), int(streams[0]["height"]))
        except Exception:
            pass

    try:
        from PIL import Image

        with Image.open(str(path)) as img:
            return img.size
    except Exception:
        return (1920, 1080)


def run_ffmpeg(args: List[str], timeout: int = 1800) -> subprocess.CompletedProcess:
    """Execute ffmpeg command cleanly and raise friendly Indonesian error on failure."""
    ffmpeg = get_ffmpeg_path()
    cmd = [ffmpeg, "-y"] + args
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    if proc.returncode != 0:
        err_tail = "\n".join(proc.stderr.splitlines()[-15:])
        raise RuntimeError(
            f"Proses penyusunan video mengalami kendala teknis. Detail: {err_tail}"
        )
    return proc


def load_audio_segment(file_path: str):
    """
    Safely load any audio/video file into pydub AudioSegment without relying on ffprobe.
    Converts non-WAV inputs via ffmpeg to a temporary PCM WAV first.
    """
    import tempfile
    from pydub import AudioSegment  # type: ignore

    path = Path(file_path)
    if path.suffix.lower() == ".wav":
        return AudioSegment.from_wav(str(path))

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)
    try:
        run_ffmpeg(
            [
                "-i",
                str(path),
                "-vn",
                "-acodec",
                "pcm_s16le",
                "-ar",
                "24000",
                "-ac",
                "2",
                str(tmp_wav),
            ]
        )
        return AudioSegment.from_wav(str(tmp_wav))
    finally:
        try:
            tmp_wav.unlink(missing_ok=True)
        except Exception:
            pass


def check_ffmpeg_health() -> Dict[str, Any]:
    try:
        path = get_ffmpeg_path()
        res = subprocess.run([path, "-version"], capture_output=True, text=True, timeout=10)
        first_line = res.stdout.splitlines()[0] if res.stdout else "Tersedia"
        return {"available": True, "path": path, "version": first_line}
    except Exception as exc:
        return {"available": False, "path": "", "version": str(exc)}
