from __future__ import annotations

import asyncio
import math
import struct
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx

from config import get_env
from utils.ffmpeg_utils import load_audio_segment, probe_media_duration


AVAILABLE_VOICES: List[Dict[str, str]] = [
    {
        "id": "id-ID-ArdiNeural",
        "name": "Ardi (Pria Indonesia - Natural)",
        "language": "id",
        "gender": "male",
        "provider": "edge_tts",
    },
    {
        "id": "id-ID-GadisNeural",
        "name": "Gadis (Wanita Indonesia - Natural)",
        "language": "id",
        "gender": "female",
        "provider": "edge_tts",
    },
    {
        "id": "en-US-AndrewNeural",
        "name": "Andrew (Pria Inggris - Podcast)",
        "language": "en",
        "gender": "male",
        "provider": "edge_tts",
    },
    {
        "id": "en-US-AvaNeural",
        "name": "Ava (Wanita Inggris - Podcast)",
        "language": "en",
        "gender": "female",
        "provider": "edge_tts",
    },
]


class BaseTTSAdapter:
    async def synthesize(self, text: str, voice_id: str, output_path: Path) -> Path:
        raise NotImplementedError


class EdgeTTSAdapter(BaseTTSAdapter):
    async def synthesize(self, text: str, voice_id: str, output_path: Path) -> Path:
        import edge_tts  # type: ignore

        output_path.parent.mkdir(parents=True, exist_ok=True)
        communicate = edge_tts.Communicate(text=text, voice=voice_id)
        await communicate.save(str(output_path))
        return output_path


class CoquiXTTSAdapter(BaseTTSAdapter):
    async def synthesize(self, text: str, voice_id: str, output_path: Path) -> Path:
        base_url = get_env("COQUI_XTTS_URL", "http://127.0.0.1:8020").rstrip("/")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{base_url}/tts_to_audio/",
                json={"text": text, "speaker_wav": voice_id, "language": "id"},
            )
            resp.raise_for_status()
            output_path.write_bytes(resp.content)
        return output_path


class ElevenLabsAdapter(BaseTTSAdapter):
    async def synthesize(self, text: str, voice_id: str, output_path: Path) -> Path:
        api_key = get_env("ELEVENLABS_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError(
                "Kunci API ElevenLabs belum diisi. Silakan atur di halaman Pengaturan AI."
            )
        output_path.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
        headers = {"xi-api-key": api_key, "Content-Type": "application/json"}
        payload = {
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.75},
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            output_path.write_bytes(resp.content)
        return output_path


def _generate_offline_speech_placeholder(
    text: str, output_path: Path, base_freq: float = 220.0
) -> Path:
    """Offline fallback if internet is unavailable for Edge-TTS."""
    words = max(1, len(text.split()))
    duration = max(1.8, min(12.0, words * 0.38))
    sample_rate = 24000
    n_samples = int(sample_rate * duration)
    wav_path = output_path.with_suffix(".wav")
    wav_path.parent.mkdir(parents=True, exist_ok=True)

    with wave.open(str(wav_path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_samples):
            t = i / sample_rate
            syllable_env = 0.5 + 0.5 * math.sin(2 * math.pi * 3.8 * t)
            pitch = base_freq + 22.0 * math.sin(2 * math.pi * 1.4 * t)
            sample = 0.25 * syllable_env * math.sin(2 * math.pi * pitch * t)
            frames.extend(struct.pack("<h", int(sample * 32767)))
        wf.writeframes(bytes(frames))
    return wav_path


class TTSEngine:
    def __init__(self) -> None:
        self.adapters: Dict[str, BaseTTSAdapter] = {
            "edge_tts": EdgeTTSAdapter(),
            "coqui_xtts": CoquiXTTSAdapter(),
            "elevenlabs": ElevenLabsAdapter(),
        }

    def list_voices(self) -> List[Dict[str, str]]:
        return AVAILABLE_VOICES

    async def synthesize(
        self,
        text: str,
        voice_id: str,
        output_path: Path,
        provider: Optional[str] = None,
    ) -> Tuple[Path, float]:
        chosen = (provider or get_env("TTS_PROVIDER", "edge_tts")).strip().lower()
        adapter = self.adapters.get(chosen, self.adapters["edge_tts"])

        try:
            saved = await adapter.synthesize(text=text, voice_id=voice_id, output_path=output_path)
            dur = probe_media_duration(str(saved))
            if dur <= 0.1:
                raise RuntimeError("Audio kosong")
            return saved, dur
        except Exception:
            # Fallback to offline audio so local render still succeeds even without internet
            freq = 185.0 if "Ardi" in voice_id or "Andrew" in voice_id else 265.0
            saved = _generate_offline_speech_placeholder(text, output_path, base_freq=freq)
            dur = probe_media_duration(str(saved))
            return saved, max(dur, 1.5)

    async def synthesize_dialogue(
        self,
        lines: List[Dict[str, str]],
        host_a_voice: str,
        host_b_voice: str,
        output_dir: Path,
    ) -> Dict[str, Any]:
        """Generate per-line audio, merge into a single podcast master track, and return timed segments."""
        from pydub import AudioSegment  # type: ignore

        output_dir.mkdir(parents=True, exist_ok=True)

        master = AudioSegment.silent(duration=350)
        cursor_sec = 0.35
        segments: List[Dict[str, Any]] = []
        gap_ms = 320

        for idx, line in enumerate(lines):
            speaker = line.get("speaker", "SPEAKER_1")
            text = line.get("text", "").strip()
            if not text:
                continue
            voice = host_a_voice if speaker == "SPEAKER_1" else host_b_voice
            seg_path = output_dir / f"dialog_{idx:03d}_{speaker.lower()}.mp3"
            actual_path, _ = await self.synthesize(text=text, voice_id=voice, output_path=seg_path)
            clip = load_audio_segment(str(actual_path))
            dur_sec = len(clip) / 1000.0

            start_sec = round(cursor_sec, 3)
            end_sec = round(cursor_sec + dur_sec, 3)
            master += clip + AudioSegment.silent(duration=gap_ms)
            cursor_sec = end_sec + (gap_ms / 1000.0)

            segments.append(
                {
                    "index": idx,
                    "speaker": speaker,
                    "text": text,
                    "start": start_sec,
                    "end": end_sec,
                    "duration": round(dur_sec, 3),
                    "audio_path": str(actual_path),
                }
            )

        master_path = output_dir / "podcast_master.wav"
        master.export(str(master_path), format="wav")
        return {
            "master_audio_path": str(master_path),
            "duration_sec": round(len(master) / 1000.0, 3),
            "segments": segments,
        }


tts_engine = TTSEngine()
