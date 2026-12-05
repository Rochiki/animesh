from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np

from config import get_env
from utils.ffmpeg_utils import load_audio_segment


def _format_ass_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    cs = int(round((seconds - int(seconds)) * 100))
    if cs >= 100:
        cs = 99
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _format_srt_time(seconds: float) -> str:
    seconds = max(0.0, seconds)
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int(round((seconds - int(seconds)) * 1000))
    if ms >= 1000:
        ms = 999
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _hex_to_ass_bgr(hex_color: str) -> str:
    """Convert #RRGGBB to ASS &H00BBGGRR format."""
    c = hex_color.strip().lstrip("#")
    if len(c) != 6:
        return "&H00FFFFFF"
    r, g, b = c[0:2], c[2:4], c[4:6]
    return f"&H00{b.upper()}{g.upper()}{r.upper()}"


class PodcastAudioEngine:
    """
    Analyzes podcast audio (including NotebookLM 2-host audio):
    1. Transcribes with faster-whisper if installed, or falls back to energy-based segmentation.
    2. Separates SPEAKER_1 vs SPEAKER_2 via pyannote.audio (if configured) or acoustic pitch/pause clustering.
    3. Plans commercial multi-cam shots (Wide / Host A / Host B).
    4. Generates .ass and .srt subtitles with speaker colors or viral karaoke highlights.
    """

    def _estimate_pitch_feature(self, samples: np.ndarray, sample_rate: int) -> float:
        """Compute spectral centroid / zero-crossing proxy to separate two voices."""
        if len(samples) < 256:
            return 0.0
        audio = samples.astype(np.float32)
        audio = audio - np.mean(audio)
        peak = np.max(np.abs(audio))
        if peak > 0:
            audio = audio / peak

        # Zero-crossing rate + FFT centroid weighted combination
        zcr = float(np.mean(np.abs(np.diff(np.sign(audio)))) * 0.5)
        spectrum = np.abs(np.fft.rfft(audio[: min(len(audio), sample_rate * 2)]))
        freqs = np.fft.rfftfreq(min(len(audio), sample_rate * 2), d=1.0 / sample_rate)
        mask = (freqs >= 85) & (freqs <= 3200)
        if np.sum(spectrum[mask]) > 1e-6:
            centroid = float(np.sum(freqs[mask] * spectrum[mask]) / np.sum(spectrum[mask]))
        else:
            centroid = 500.0
        return centroid + (zcr * 1500.0)

    def _acoustic_diarize_and_segment(self, audio_path: Path) -> List[Dict[str, Any]]:
        from pydub.silence import detect_nonsilent  # type: ignore

        seg = load_audio_segment(str(audio_path)).set_channels(1)
        total_ms = len(seg)
        if total_ms <= 0:
            return []

        silence_thresh = max(-52.0, seg.dBFS - 14.0) if seg.dBFS != float("-inf") else -42.0
        nonsilent = detect_nonsilent(seg, min_silence_len=360, silence_thresh=silence_thresh)

        if not nonsilent:
            # Split into uniform 4-second conversational blocks if audio is continuous
            step = 4000
            nonsilent = [[i, min(i + step, total_ms)] for i in range(0, total_ms, step)]

        # Merge ultra-short fragments and split overly long monologues (>11s)
        refined: List[List[int]] = []
        for start_ms, end_ms in nonsilent:
            if refined and (start_ms - refined[-1][1]) < 260 and (end_ms - refined[-1][0]) < 8000:
                refined[-1][1] = end_ms
            else:
                cur_s = start_ms
                while end_ms - cur_s > 11000:
                    refined.append([cur_s, cur_s + 7500])
                    cur_s += 7500
                if end_ms - cur_s >= 300:
                    refined.append([cur_s, end_ms])

        if not refined:
            refined = [[0, total_ms]]

        features: List[float] = []
        for s_ms, e_ms in refined:
            chunk = seg[s_ms:e_ms]
            arr = np.array(chunk.get_array_of_samples())
            features.append(self._estimate_pitch_feature(arr, chunk.frame_rate))

        median_feat = float(np.median(features)) if features else 500.0
        spread = float(np.std(features)) if len(features) > 1 else 0.0

        segments: List[Dict[str, Any]] = []
        for idx, (s_ms, e_ms) in enumerate(refined):
            if spread > 35.0:
                speaker = "SPEAKER_1" if features[idx] <= median_feat else "SPEAKER_2"
            else:
                # If voices are very similar in pitch, alternate cleanly on pauses
                speaker = "SPEAKER_1" if idx % 2 == 0 else "SPEAKER_2"

            segments.append(
                {
                    "index": idx,
                    "speaker": speaker,
                    "start": round(s_ms / 1000.0, 3),
                    "end": round(e_ms / 1000.0, 3),
                    "duration": round((e_ms - s_ms) / 1000.0, 3),
                    "text": f"Percakapan Pembicara {'1' if speaker == 'SPEAKER_1' else '2'} (bagian {idx + 1})",
                    "words": [],
                }
            )
        return segments

    def _try_pyannote(self, audio_path: Path) -> Optional[List[Dict[str, Any]]]:
        provider = get_env("DIARIZATION_PROVIDER", "acoustic_fallback").strip().lower()
        hf_token = get_env("HUGGINGFACE_TOKEN", "").strip()
        if provider not in ("pyannote", "auto") or not hf_token:
            return None
        try:
            from pyannote.audio import Pipeline  # type: ignore

            pipeline = Pipeline.from_pretrained(
                "pyannote/speaker-diarization-3.1", use_auth_token=hf_token
            )
            diarization = pipeline(str(audio_path), num_speakers=2)
            speaker_map: Dict[str, str] = {}
            results: List[Dict[str, Any]] = []
            for idx, (turn, _, spk) in enumerate(diarization.itertracks(yield_label=True)):
                if spk not in speaker_map:
                    speaker_map[spk] = "SPEAKER_1" if len(speaker_map) == 0 else "SPEAKER_2"
                results.append(
                    {
                        "index": idx,
                        "speaker": speaker_map[spk],
                        "start": round(float(turn.start), 3),
                        "end": round(float(turn.end), 3),
                        "duration": round(float(turn.end - turn.start), 3),
                        "text": "",
                        "words": [],
                    }
                )
            return results if results else None
        except Exception:
            return None

    def _try_faster_whisper(
        self, audio_path: Path, language: str = "id"
    ) -> Optional[List[Dict[str, Any]]]:
        provider = get_env("WHISPER_PROVIDER", "auto").strip().lower()
        if provider == "fallback":
            return None
        try:
            from faster_whisper import WhisperModel  # type: ignore

            model_size = get_env("WHISPER_MODEL_SIZE", "small")
            model = WhisperModel(model_size, device="cpu", compute_type="int8")
            raw_segments, _ = model.transcribe(
                str(audio_path),
                language=language if language != "auto" else None,
                word_timestamps=True,
                vad_filter=True,
            )
            results: List[Dict[str, Any]] = []
            for idx, seg in enumerate(raw_segments):
                words = [
                    {
                        "word": w.word.strip(),
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                    }
                    for w in (seg.words or [])
                    if w.word.strip()
                ]
                results.append(
                    {
                        "index": idx,
                        "start": round(float(seg.start), 3),
                        "end": round(float(seg.end), 3),
                        "duration": round(float(seg.end - seg.start), 3),
                        "text": seg.text.strip(),
                        "words": words,
                    }
                )
            return results if results else None
        except Exception:
            return None

    def analyze_audio(self, audio_path: str, language: str = "id") -> Dict[str, Any]:
        """Full podcast audio analysis: diarization + transcript + multi-cam shot plan."""
        path = Path(audio_path)
        if not path.exists():
            raise FileNotFoundError("File audio tidak ditemukan di komputer Anda.")

        diarized = self._try_pyannote(path)
        diarization_engine = "pyannote" if diarized else "acoustic_fallback"
        if not diarized:
            diarized = self._acoustic_diarize_and_segment(path)

        whisper_segs = self._try_faster_whisper(path, language=language)
        transcript_engine = "faster_whisper" if whisper_segs else "acoustic_fallback"

        if whisper_segs:
            # Align Whisper text segments to diarized speaker turns by maximum time overlap
            merged: List[Dict[str, Any]] = []
            for idx, wseg in enumerate(whisper_segs):
                best_spk = "SPEAKER_1" if idx % 2 == 0 else "SPEAKER_2"
                best_overlap = 0.0
                for dseg in diarized:
                    ov = max(0.0, min(wseg["end"], dseg["end"]) - max(wseg["start"], dseg["start"]))
                    if ov > best_overlap:
                        best_overlap = ov
                        best_spk = dseg["speaker"]
                merged.append(
                    {
                        "index": idx,
                        "speaker": best_spk,
                        "start": wseg["start"],
                        "end": wseg["end"],
                        "duration": wseg["duration"],
                        "text": wseg["text"],
                        "words": wseg["words"],
                    }
                )
            segments = merged
        else:
            segments = diarized

        total_duration = max((s["end"] for s in segments), default=0.0)
        shots = self.plan_multicam_shots(segments, total_duration)

        return {
            "audio_path": str(path),
            "duration_sec": round(total_duration, 3),
            "diarization_engine": diarization_engine,
            "transcript_engine": transcript_engine,
            "segments": segments,
            "shots": shots,
        }

    def plan_multicam_shots(
        self, segments: List[Dict[str, Any]], total_duration: float
    ) -> List[Dict[str, Any]]:
        """
        Build TV/YouTube-style multi-cam plan:
        - Opens with a brief Wide Shot (2s) if long enough
        - Close-up Host A when SPEAKER_1 talks
        - Close-up Host B when SPEAKER_2 talks
        - Periodic Wide Shot reaction cut every ~14s or during pauses
        """
        if not segments:
            return [{"camera": "wide", "speaker": "BOTH", "start": 0.0, "end": max(total_duration, 4.0)}]

        shots: List[Dict[str, Any]] = []
        cursor = 0.0
        last_wide_time = 0.0

        for idx, seg in enumerate(segments):
            s_start = float(seg["start"])
            s_end = float(seg["end"])
            spk = seg.get("speaker", "SPEAKER_1")

            # Gap before this segment -> Wide Shot
            if s_start - cursor >= 0.45:
                shots.append(
                    {
                        "camera": "wide",
                        "speaker": "BOTH",
                        "start": round(cursor, 3),
                        "end": round(s_start, 3),
                    }
                )
                last_wide_time = s_start
                cursor = s_start

            # Opening wide shot for natural podcast intro
            if idx == 0 and (s_end - cursor) > 3.2:
                wide_end = round(cursor + 1.8, 3)
                shots.append(
                    {
                        "camera": "wide",
                        "speaker": spk,
                        "start": round(cursor, 3),
                        "end": wide_end,
                    }
                )
                cursor = wide_end
                last_wide_time = wide_end

            cam = "host_a" if spk == "SPEAKER_1" else "host_b"

            # Insert occasional wide-shot breathing room on long stretches
            if (s_start - last_wide_time) >= 14.0 and (s_end - cursor) > 3.0:
                mid_end = round(cursor + 1.8, 3)
                shots.append(
                    {
                        "camera": "wide",
                        "speaker": spk,
                        "start": round(cursor, 3),
                        "end": mid_end,
                    }
                )
                cursor = mid_end
                last_wide_time = mid_end

            if s_end > cursor:
                shots.append(
                    {
                        "camera": cam,
                        "speaker": spk,
                        "start": round(cursor, 3),
                        "end": round(s_end, 3),
                    }
                )
                cursor = s_end

        if total_duration - cursor > 0.2:
            shots.append(
                {
                    "camera": "wide",
                    "speaker": "BOTH",
                    "start": round(cursor, 3),
                    "end": round(total_duration, 3),
                }
            )

        return shots

    def generate_ass_subtitles(
        self,
        segments: List[Dict[str, Any]],
        output_path: Path,
        width: int = 1920,
        height: int = 1080,
        style_mode: str = "podcast_dual",
        speaker1_color: str = "#38BDF8",
        speaker2_color: str = "#F472B6",
        highlight_color: str = "#FACC15",
        font_family: str = "Arial",
    ) -> Path:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        is_vertical = height > width
        font_size = 64 if is_vertical else 52
        margin_v = 260 if is_vertical else 75

        c1 = _hex_to_ass_bgr(speaker1_color)
        c2 = _hex_to_ass_bgr(speaker2_color)
        ch = _hex_to_ass_bgr(highlight_color)

        header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Speaker1,{font_family},{font_size},{c1},&H00FFFFFF,&H00101018,&H80000000,1,0,0,0,100,100,0,0,1,4,2,2,80,80,{margin_v},1
Style: Speaker2,{font_family},{font_size},{c2},&H00FFFFFF,&H00101018,&H80000000,1,0,0,0,100,100,0,0,1,4,2,2,80,80,{margin_v},1
Style: Karaoke,{font_family},{font_size + 8},{ch},&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,6,3,2,60,60,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
        lines = [header]
        for seg in segments:
            text = (seg.get("text") or "").strip().replace("\n", " ")
            if not text:
                continue
            start_str = _format_ass_time(float(seg.get("start", 0.0)))
            end_str = _format_ass_time(float(seg.get("end", 1.0)))
            speaker = seg.get("speaker", "SPEAKER_1")

            if style_mode == "karaoke_viral":
                words = seg.get("words") or []
                if words:
                    parts = []
                    for w in words:
                        dur_cs = max(8, int(round((w["end"] - w["start"]) * 100)))
                        parts.append(f"{{\\kf{dur_cs}}}{w['word']}")
                    body = " ".join(parts)
                else:
                    raw_words = text.split()
                    seg_dur = max(0.5, float(seg.get("end", 1.0)) - float(seg.get("start", 0.0)))
                    per_word_cs = max(10, int(round((seg_dur / max(1, len(raw_words))) * 100)))
                    body = " ".join(f"{{\\kf{per_word_cs}}}{w}" for w in raw_words)
                lines.append(f"Dialogue: 0,{start_str},{end_str},Karaoke,,0,0,0,,{body}\n")
            else:
                style_name = "Speaker1" if speaker == "SPEAKER_1" else "Speaker2"
                lines.append(f"Dialogue: 0,{start_str},{end_str},{style_name},,0,0,0,,{text}\n")

        output_path.write_text("".join(lines), encoding="utf-8")
        return output_path

    def generate_srt_subtitles(self, segments: List[Dict[str, Any]], output_path: Path) -> Path:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        blocks: List[str] = []
        for i, seg in enumerate(segments, start=1):
            text = (seg.get("text") or "").strip()
            if not text:
                continue
            s = _format_srt_time(float(seg.get("start", 0.0)))
            e = _format_srt_time(float(seg.get("end", 1.0)))
            blocks.append(f"{i}\n{s} --> {e}\n{text}\n")
        output_path.write_text("\n".join(blocks), encoding="utf-8")
        return output_path


podcast_audio_engine = PodcastAudioEngine()
