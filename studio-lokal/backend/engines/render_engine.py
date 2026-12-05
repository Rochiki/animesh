from __future__ import annotations

import asyncio
import functools
import json
import subprocess
import uuid
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

from config import CHARACTERS_DIR, TEMPLATES_DIR, get_env, get_project_dirs
from engines.lipsync_engine import lipsync_engine
from engines.podcast_audio_engine import podcast_audio_engine
from engines.tts_engine import tts_engine
from engines.video_gen_engine import video_gen_engine
from utils.ffmpeg_utils import get_ffmpeg_path, load_audio_segment, probe_media_duration, run_ffmpeg

ProgressCallback = Callable[[int, str], None]


def _resolve_dimensions(aspect_ratio: str, resolution: str) -> Tuple[int, int]:
    is_4k = (resolution or "1080p").lower() == "4k"
    if aspect_ratio == "9:16":
        return (2160, 3840) if is_4k else (1080, 1920)
    if aspect_ratio == "1:1":
        return (2160, 2160) if is_4k else (1080, 1080)
    return (3840, 2160) if is_4k else (1920, 1080)


@functools.lru_cache(maxsize=16)
def _ffmpeg_has_filter(filter_name: str) -> bool:
    try:
        ffmpeg = get_ffmpeg_path()
        res = subprocess.run([ffmpeg, "-filters"], capture_output=True, text=True, timeout=10)
        return filter_name in res.stdout
    except Exception:
        return False


def _escape_ass_path(path: Path) -> str:
    s = str(path).replace("\\", "/")
    s = s.replace(":", "\\:").replace("'", "\\'")
    return s


class RenderEngine:
    """
    Commercial-grade FFmpeg Video Production Pipeline:
    - Podcast Multi-Cam Switching (Wide / Host A / Host B)
    - Presenter + Slide Layouts (Fullscreen / Corner Circle / Split-Screen)
    - Film & Animasi Storyboard with Camera Presets & Character Consistency
    - Viral 9:16 Auto-Clipper with Smart Crop + Karaoke Subtitles
    - Brand Kit Watermark + Intro/Outro Concatenation
    - Audio Normalization + Music Auto-Ducking
    - Real-time progress reporting for SSE streaming
    """

    def _master_audio(
        self,
        voice_audio_path: Path,
        output_path: Path,
        music_path: Optional[Path] = None,
        music_volume_db: float = -16.0,
        normalize: bool = True,
        auto_ducking: bool = True,
    ) -> Path:
        """Fast single-pass FFmpeg audio mastering (normalization + sidechain auto-ducking)."""
        output_path.parent.mkdir(parents=True, exist_ok=True)
        voice_filter = "dynaudnorm=f=150:g=15" if normalize else "anull"

        if music_path and music_path.exists():
            if auto_ducking:
                fc = (
                    f"[0:a]{voice_filter},asplit=2[vout][vsc];"
                    f"[1:a]volume={music_volume_db}dB[mb];"
                    f"[mb][vsc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[mduck];"
                    f"[vout][mduck]amix=inputs=2:duration=first:dropout_transition=2[aout]"
                )
            else:
                fc = (
                    f"[0:a]{voice_filter}[vout];"
                    f"[1:a]volume={music_volume_db}dB[mb];"
                    f"[vout][mb]amix=inputs=2:duration=first:dropout_transition=2[aout]"
                )
            run_ffmpeg(
                [
                    "-i",
                    str(voice_audio_path),
                    "-stream_loop",
                    "-1",
                    "-i",
                    str(music_path),
                    "-filter_complex",
                    fc,
                    "-map",
                    "[aout]",
                    "-ar",
                    "48000",
                    "-ac",
                    "2",
                    "-c:a",
                    "pcm_s16le",
                    str(output_path),
                ]
            )
            return output_path

        run_ffmpeg(
            [
                "-i",
                str(voice_audio_path),
                "-af",
                voice_filter,
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(output_path),
            ]
        )
        return output_path

    def _compose_podcast_frame(
        self,
        studio_bg: Path,
        host_a_img: Path,
        host_b_img: Path,
        camera: str,
        active_speaker: str,
        output_path: Path,
        width: int,
        height: int,
        speaker1_color: str = "#38BDF8",
        speaker2_color: str = "#F472B6",
    ) -> Path:
        """
        Compose studio + 2 hosts into a crisp commercial broadcast frame for:
        - `wide`: Both hosts seated at the studio desk
        - `host_a`: Close-up camera on Host A
        - `host_b`: Close-up camera on Host B
        """
        bg = Image.open(str(studio_bg)).convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)

        tmp_a = output_path.parent / f"_spr_a_{camera}_{active_speaker}.png"
        tmp_b = output_path.parent / f"_spr_b_{camera}_{active_speaker}.png"

        a_speaking = active_speaker == "SPEAKER_1"
        b_speaking = active_speaker == "SPEAKER_2"

        if camera == "wide":
            char_w = int(width * 0.30)
            char_h = int(height * 0.68)
            pa = lipsync_engine.prepare_character_state_image(
                host_a_img, tmp_a, is_speaking=a_speaking, accent_hex=speaker1_color, target_size=(char_w, char_h)
            )
            pb = lipsync_engine.prepare_character_state_image(
                host_b_img, tmp_b, is_speaking=b_speaking, accent_hex=speaker2_color, target_size=(char_w, char_h)
            )
            ia = Image.open(str(pa)).convert("RGBA")
            ib = Image.open(str(pb)).convert("RGBA")
            y_pos = int(height * 0.22)
            bg.alpha_composite(ia, (int(width * 0.11), y_pos))
            bg.alpha_composite(ib, (int(width * 0.59), y_pos))
        elif camera == "host_a":
            # Zoom into left side of studio + close-up Host A
            crop_box = (0, int(height * 0.05), int(width * 0.72), int(height * 0.77))
            bg = bg.crop(crop_box).resize((width, height), Image.Resampling.LANCZOS)
            char_w = int(width * 0.44)
            char_h = int(height * 0.88)
            pa = lipsync_engine.prepare_character_state_image(
                host_a_img, tmp_a, is_speaking=True, accent_hex=speaker1_color, target_size=(char_w, char_h)
            )
            ia = Image.open(str(pa)).convert("RGBA")
            bg.alpha_composite(ia, ((width - char_w) // 2, int(height * 0.10)))
        else:
            # Zoom into right side of studio + close-up Host B
            crop_box = (int(width * 0.28), int(height * 0.05), width, int(height * 0.77))
            bg = bg.crop(crop_box).resize((width, height), Image.Resampling.LANCZOS)
            char_w = int(width * 0.44)
            char_h = int(height * 0.88)
            pb = lipsync_engine.prepare_character_state_image(
                host_b_img, tmp_b, is_speaking=True, accent_hex=speaker2_color, target_size=(char_w, char_h)
            )
            ib = Image.open(str(pb)).convert("RGBA")
            bg.alpha_composite(ib, ((width - char_w) // 2, int(height * 0.10)))

        bg.convert("RGB").save(str(output_path), "PNG")
        return output_path

    def _compose_presenter_frame(
        self,
        studio_bg: Path,
        slide_img: Optional[Path],
        presenter_img: Path,
        layout: str,
        output_path: Path,
        width: int,
        height: int,
        accent_color: str = "#6366F1",
    ) -> Path:
        bg = Image.open(str(studio_bg)).convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)
        tmp_p = output_path.parent / f"_presenter_{layout}.png"

        if layout == "fullscreen":
            cw, ch = int(width * 0.42), int(height * 0.86)
            pp = lipsync_engine.prepare_character_state_image(
                presenter_img, tmp_p, is_speaking=True, accent_hex=accent_color, target_size=(cw, ch)
            )
            ip = Image.open(str(pp)).convert("RGBA")
            bg.alpha_composite(ip, ((width - cw) // 2, int(height * 0.12)))
        elif layout == "corner_circle":
            if slide_img and slide_img.exists():
                sl = Image.open(str(slide_img)).convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)
                bg = sl
            circle_d = int(min(width, height) * 0.30)
            pp = lipsync_engine.prepare_character_state_image(
                presenter_img,
                tmp_p,
                is_speaking=True,
                accent_hex=accent_color,
                circular=True,
                target_size=(circle_d, circle_d),
            )
            ip = Image.open(str(pp)).convert("RGBA")
            bg.alpha_composite(ip, (width - circle_d - 48, height - circle_d - 48))
        else:
            # split_screen: slide left 62%, presenter right 36%
            if slide_img and slide_img.exists():
                sw, sh = int(width * 0.59), int(height * 0.74)
                sl = Image.open(str(slide_img)).convert("RGBA").resize((sw, sh), Image.Resampling.LANCZOS)
                bg.alpha_composite(sl, (int(width * 0.05), int(height * 0.10)))
            cw, ch = int(width * 0.32), int(height * 0.78)
            pp = lipsync_engine.prepare_character_state_image(
                presenter_img, tmp_p, is_speaking=True, accent_hex=accent_color, target_size=(cw, ch)
            )
            ip = Image.open(str(pp)).convert("RGBA")
            bg.alpha_composite(ip, (int(width * 0.66), int(height * 0.16)))

        bg.convert("RGB").save(str(output_path), "PNG")
        return output_path

    def _render_image_clip(
        self,
        image_path: Path,
        output_clip: Path,
        duration_sec: float,
        width: int,
        height: int,
        fps: int = 30,
        camera_preset: str = "statis",
    ) -> Path:
        dur = max(0.35, duration_sec)
        preset = (camera_preset or "statis").lower()
        if preset in ("statis", "wide", "host_a", "host_b"):
            # Fast still-image encoding (10x faster than zoompan)
            run_ffmpeg(
                [
                    "-loop",
                    "1",
                    "-framerate",
                    "2",
                    "-i",
                    str(image_path),
                    "-t",
                    f"{dur:.3f}",
                    "-vf",
                    f"scale={width}:{height}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop={width}:{height}",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-tune",
                    "stillimage",
                    "-pix_fmt",
                    "yuv420p",
                    "-r",
                    str(fps),
                    "-threads",
                    "0",
                    str(output_clip),
                ]
            )
            return output_clip

        vf = video_gen_engine.get_camera_zoompan_filter(
            camera_preset=preset,
            duration_sec=dur,
            width=width,
            height=height,
            fps=fps,
        )
        run_ffmpeg(
            [
                "-loop",
                "1",
                "-i",
                str(image_path),
                "-t",
                f"{dur:.3f}",
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-pix_fmt",
                "yuv420p",
                "-r",
                str(fps),
                "-threads",
                "0",
                str(output_clip),
            ]
        )
        return output_clip

    def _concat_clips(self, clip_paths: List[Path], output_path: Path) -> Path:
        if len(clip_paths) == 1:
            if clip_paths[0] != output_path:
                output_path.write_bytes(clip_paths[0].read_bytes())
            return output_path

        list_file = output_path.parent / f"concat_{uuid.uuid4().hex[:8]}.txt"
        lines = [f"file '{str(p).replace(chr(39), chr(39) + chr(92) + chr(39) + chr(39))}'\n" for p in clip_paths]
        list_file.write_text("".join(lines), encoding="utf-8")
        run_ffmpeg(
            [
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(list_file),
                "-c",
                "copy",
                str(output_path),
            ]
        )
        return output_path

    def _apply_brand_and_subtitles(
        self,
        video_in: Path,
        audio_in: Optional[Path],
        output_out: Path,
        brand_kit: Optional[Dict[str, Any]],
        ass_path: Optional[Path],
        width: int,
        height: int,
        fps: int,
    ) -> Path:
        inputs = ["-i", str(video_in)]
        audio_input_idx = None
        if audio_in and audio_in.exists():
            audio_input_idx = 1
            inputs += ["-i", str(audio_in)]

        logo_input_idx = None
        logo_path_str = (brand_kit or {}).get("logo_path", "") if brand_kit else ""
        if logo_path_str and Path(logo_path_str).exists():
            logo_input_idx = 2 if audio_input_idx is not None else 1
            inputs += ["-i", logo_path_str]

        filter_chains: List[str] = []
        current_v = "[0:v]"

        # Burn-in ASS subtitles if ffmpeg supports libass
        if ass_path and ass_path.exists() and _ffmpeg_has_filter("ass"):
            escaped = _escape_ass_path(ass_path)
            filter_chains.append(f"{current_v}ass='{escaped}'[vsub]")
            current_v = "[vsub]"

        # Overlay Brand Kit logo/watermark
        if logo_input_idx is not None and brand_kit:
            pos = brand_kit.get("logo_position", "top-right")
            opacity = float(brand_kit.get("logo_opacity", 0.85))
            logo_w = max(90, int(width * 0.11))
            margin = 36
            pos_map = {
                "top-left": f"{margin}:{margin}",
                "top-right": f"W-w-{margin}:{margin}",
                "bottom-left": f"{margin}:H-h-{margin}",
                "bottom-right": f"W-w-{margin}:H-h-{margin}",
            }
            xy = pos_map.get(pos, pos_map["top-right"])
            filter_chains.append(
                f"[{logo_input_idx}:v]scale={logo_w}:-1,format=rgba,colorchannelmixer=aa={opacity:.2f}[logo]"
            )
            filter_chains.append(f"{current_v}[logo]overlay={xy}[vbrand]")
            current_v = "[vbrand]"

        cmd = list(inputs)
        if filter_chains:
            cmd += ["-filter_complex", ";".join(filter_chains), "-map", current_v]
        else:
            cmd += ["-map", "0:v"]

        if audio_input_idx is not None:
            cmd += ["-map", f"{audio_input_idx}:a"]
        else:
            cmd += ["-map", "0:a?"]

        cmd += [
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "21",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(fps),
            "-threads",
            "0",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(output_out),
        ]
        run_ffmpeg(cmd)
        return output_out

    def _stitch_intro_outro(
        self,
        main_video: Path,
        output_final: Path,
        brand_kit: Optional[Dict[str, Any]],
        width: int,
        height: int,
        fps: int,
    ) -> Path:
        intro_str = (brand_kit or {}).get("intro_path", "") if brand_kit else ""
        outro_str = (brand_kit or {}).get("outro_path", "") if brand_kit else ""
        parts: List[Path] = []
        if intro_str and Path(intro_str).exists():
            parts.append(Path(intro_str))
        parts.append(main_video)
        if outro_str and Path(outro_str).exists():
            parts.append(Path(outro_str))

        if len(parts) == 1:
            if main_video != output_final:
                output_final.write_bytes(main_video.read_bytes())
            return output_final

        # Normalize each segment to identical resolution/fps/audio before concat
        norm_clips: List[Path] = []
        for idx, p in enumerate(parts):
            np_out = output_final.parent / f"_norm_part_{idx}.mp4"
            run_ffmpeg(
                [
                    "-i",
                    str(p),
                    "-vf",
                    f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
                    f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,fps={fps}",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
                    "-ac",
                    "2",
                    str(np_out),
                ]
            )
            norm_clips.append(np_out)

        return self._concat_clips(norm_clips, output_final)

    async def render_project(
        self,
        project: Dict[str, Any],
        scenes: List[Dict[str, Any]],
        characters_map: Dict[str, Dict[str, Any]],
        brand_kit: Optional[Dict[str, Any]],
        on_progress: Optional[ProgressCallback] = None,
    ) -> Path:
        def report(pct: int, msg: str) -> None:
            if on_progress:
                on_progress(pct, msg)

        project_id = project["id"]
        mode = project["mode"]
        cfg = project.get("config") or {}
        aspect_ratio = project.get("aspect_ratio", "9:16" if mode == "clipper" else "16:9")
        resolution = project.get("resolution", get_env("DEFAULT_RESOLUTION", "1080p"))
        fps = int(get_env("DEFAULT_FPS", "30") or "30")
        width, height = _resolve_dimensions(aspect_ratio, resolution)

        dirs = get_project_dirs(project_id)
        work_dir = dirs["temp"] / f"job_{uuid.uuid4().hex[:8]}"
        work_dir.mkdir(parents=True, exist_ok=True)

        report(8, "Menyiapkan aset dan ruang studio...")

        music_path_str = cfg.get("music_path", "")
        music_path = Path(music_path_str) if music_path_str and Path(music_path_str).exists() else None
        normalize_audio = bool(cfg.get("audio_normalize", True))
        auto_ducking = bool(cfg.get("auto_ducking", True))
        subtitle_enabled = bool(cfg.get("subtitle_enabled", True))
        font_family = (brand_kit or {}).get("font_family", "Arial")

        ass_path: Optional[Path] = None
        master_audio_path: Optional[Path] = None
        raw_video_path = work_dir / "composed_raw.mp4"

        # =====================================================================
        # MODE 1: STUDIO PODCAST VIDEO (Multi-Cam + NotebookLM Audio / Script)
        # =====================================================================
        if mode == "podcast":
            report(18, "Memisahkan suara pembicara...")
            studio_bg = Path(cfg.get("studio_bg") or str(TEMPLATES_DIR / "studio_podcast_kayu.png"))
            if not studio_bg.exists():
                studio_bg = TEMPLATES_DIR / "studio_podcast_kayu.png"

            host_a = characters_map.get(cfg.get("host_a_id", "char-raka")) or {}
            host_b = characters_map.get(cfg.get("host_b_id", "char-nadia")) or {}
            host_a_img = Path(host_a.get("image_path") or str(CHARACTERS_DIR / "host_raka.png"))
            host_b_img = Path(host_b.get("image_path") or str(CHARACTERS_DIR / "host_nadia.png"))

            audio_source = cfg.get("podcast_audio_path", "")
            segments: List[Dict[str, Any]] = []

            if audio_source and Path(audio_source).exists():
                raw_voice = Path(audio_source)
                if scenes:
                    segments = [
                        {
                            "speaker": s.get("speaker_id", "SPEAKER_1"),
                            "text": s.get("script_text", ""),
                            "start": float(s.get("start_sec", 0.0)),
                            "end": float(s.get("end_sec", 3.0)),
                        }
                        for s in scenes
                    ]
                    total_dur = max(probe_media_duration(str(raw_voice)), max((x["end"] for x in segments), default=4.0))
                    shots = podcast_audio_engine.plan_multicam_shots(segments, total_dur)
                else:
                    analysis = podcast_audio_engine.analyze_audio(str(raw_voice))
                    segments = analysis["segments"]
                    shots = analysis["shots"]
            else:
                # Synthesize dialogue from scenes if user typed a 2-person script
                lines = [
                    {
                        "speaker": s.get("speaker_id", "SPEAKER_1"),
                        "text": s.get("script_text") or "Halo selamat datang di studio podcast kami!",
                    }
                    for s in scenes
                ]
                if not lines:
                    lines = [
                        {"speaker": "SPEAKER_1", "text": "Halo semuanya, selamat datang di podcast hari ini!"},
                        {"speaker": "SPEAKER_2", "text": "Betul sekali! Hari ini kita akan membahas topik menarik secara santai."},
                    ]
                synth = await tts_engine.synthesize_dialogue(
                    lines=lines,
                    host_a_voice=host_a.get("voice_id", "id-ID-ArdiNeural"),
                    host_b_voice=host_b.get("voice_id", "id-ID-GadisNeural"),
                    output_dir=work_dir / "tts",
                )
                raw_voice = Path(synth["master_audio_path"])
                segments = synth["segments"]
                shots = podcast_audio_engine.plan_multicam_shots(segments, synth["duration_sec"])

            report(40, "Menghidupkan karakter...")
            master_audio_path = self._master_audio(
                raw_voice,
                work_dir / "master_audio.wav",
                music_path=music_path,
                normalize=normalize_audio,
                auto_ducking=auto_ducking,
            )

            report(58, "Menyusun kamera & teks...")
            shot_clips: List[Path] = []
            frame_cache: Dict[Tuple[str, str], Path] = {}
            speaker1_color = cfg.get("speaker1_color", "#38BDF8")
            speaker2_color = cfg.get("speaker2_color", "#F472B6")
            auto_multicam = bool(cfg.get("auto_multicam", True))

            for idx, shot in enumerate(shots):
                cam = shot["camera"] if auto_multicam else "wide"
                spk = shot.get("speaker", "BOTH")
                dur = max(0.35, float(shot["end"]) - float(shot["start"]))
                cache_key = (cam, spk)
                if cache_key in frame_cache:
                    frame_png = frame_cache[cache_key]
                else:
                    frame_png = work_dir / f"frame_{cam}_{spk}.png"
                    self._compose_podcast_frame(
                        studio_bg=studio_bg,
                        host_a_img=host_a_img,
                        host_b_img=host_b_img,
                        camera=cam,
                        active_speaker=spk,
                        output_path=frame_png,
                        width=width,
                        height=height,
                        speaker1_color=speaker1_color,
                        speaker2_color=speaker2_color,
                    )
                    frame_cache[cache_key] = frame_png
                clip_mp4 = work_dir / f"shot_{idx:03d}.mp4"
                self._render_image_clip(frame_png, clip_mp4, dur, width, height, fps=fps, camera_preset="statis")
                shot_clips.append(clip_mp4)

            self._concat_clips(shot_clips, raw_video_path)

            if subtitle_enabled and segments:
                ass_path = podcast_audio_engine.generate_ass_subtitles(
                    segments=segments,
                    output_path=work_dir / "subtitles.ass",
                    width=width,
                    height=height,
                    style_mode=cfg.get("subtitle_style", "podcast_dual"),
                    speaker1_color=speaker1_color,
                    speaker2_color=speaker2_color,
                    font_family=font_family,
                )

        # =====================================================================
        # MODE 2: PRESENTER & BISNIS (HeyGen Style + Slides)
        # =====================================================================
        elif mode == "presenter":
            report(20, "Menyiapkan suara presenter...")
            studio_bg = Path(cfg.get("studio_bg") or str(TEMPLATES_DIR / "studio_presenter_berita.png"))
            presenter = characters_map.get(cfg.get("presenter_id", "char-bima")) or {}
            presenter_img = Path(presenter.get("image_path") or str(CHARACTERS_DIR / "presenter_bima.png"))
            layout = cfg.get("layout", "split_screen")
            accent = (brand_kit or {}).get("primary_color", "#6366F1")

            work_scenes = scenes or [
                {
                    "title": "Pembukaan",
                    "script_text": "Selamat datang di presentasi bisnis kami. Mari simak informasi penting berikut ini.",
                    "background_asset": "",
                }
            ]

            from pydub import AudioSegment  # type: ignore

            AudioSegment.converter = get_ffmpeg_path()
            full_voice = AudioSegment.empty()
            cursor = 0.0
            segments = []
            clips: List[Path] = []

            report(45, "Menghidupkan karakter...")
            for idx, sc in enumerate(work_scenes):
                text = (sc.get("script_text") or sc.get("title") or "Presentasi slide.").strip()
                aud_file = sc.get("audio_path", "")
                if aud_file and Path(aud_file).exists():
                    seg_audio_path = Path(aud_file)
                else:
                    seg_audio_path, _ = await tts_engine.synthesize(
                        text=text,
                        voice_id=presenter.get("voice_id", "id-ID-ArdiNeural"),
                        output_path=work_dir / f"pres_{idx:03d}.mp3",
                    )
                aud_seg = load_audio_segment(str(seg_audio_path))
                dur = max(1.5, len(aud_seg) / 1000.0)
                full_voice += aud_seg + AudioSegment.silent(duration=250)

                slide_asset = Path(sc["background_asset"]) if sc.get("background_asset") else None
                frame_png = work_dir / f"slide_{idx:03d}.png"
                self._compose_presenter_frame(
                    studio_bg=studio_bg,
                    slide_img=slide_asset,
                    presenter_img=presenter_img,
                    layout=layout,
                    output_path=frame_png,
                    width=width,
                    height=height,
                    accent_color=accent,
                )
                clip_mp4 = work_dir / f"slide_{idx:03d}.mp4"
                self._render_image_clip(frame_png, clip_mp4, dur + 0.25, width, height, fps=fps, camera_preset="statis")
                clips.append(clip_mp4)

                segments.append(
                    {
                        "speaker": "SPEAKER_1",
                        "text": text,
                        "start": round(cursor, 3),
                        "end": round(cursor + dur, 3),
                    }
                )
                cursor += dur + 0.25

            raw_voice_wav = work_dir / "presenter_voice.wav"
            full_voice.export(str(raw_voice_wav), format="wav")
            master_audio_path = self._master_audio(
                raw_voice_wav,
                work_dir / "master_audio.wav",
                music_path=music_path,
                normalize=normalize_audio,
                auto_ducking=auto_ducking,
            )
            report(68, "Menyusun kamera & teks...")
            self._concat_clips(clips, raw_video_path)
            if subtitle_enabled and segments:
                ass_path = podcast_audio_engine.generate_ass_subtitles(
                    segments=segments,
                    output_path=work_dir / "subtitles.ass",
                    width=width,
                    height=height,
                    style_mode="clean_news",
                    speaker1_color="#FFFFFF",
                    font_family=font_family,
                )

        # =====================================================================
        # MODE 3: FILM & ANIMASI AI (Storyboard Sinematik)
        # =====================================================================
        elif mode == "film":
            report(22, "Membuat adegan cerita...")
            main_char = characters_map.get(cfg.get("main_character_id", "char-kira")) or {}
            char_img = Path(main_char.get("image_path") or str(CHARACTERS_DIR / "karakter_kira.png"))
            default_style = cfg.get("visual_style", "pixar_3d")

            work_scenes = scenes or [
                {
                    "title": "Adegan 1",
                    "script_text": "Di sebuah lembah senja yang tenang, petualangan besar baru saja dimulai.",
                    "camera_preset": "zoom_pelan",
                    "visual_style": default_style,
                }
            ]

            from pydub import AudioSegment  # type: ignore

            AudioSegment.converter = get_ffmpeg_path()
            full_voice = AudioSegment.empty()
            cursor = 0.0
            segments = []
            clips = []

            for idx, sc in enumerate(work_scenes):
                text = (sc.get("script_text") or sc.get("title") or "Adegan cerita.").strip()
                style = sc.get("visual_style") or default_style
                cam_preset = sc.get("camera_preset") or cfg.get("default_camera", "zoom_pelan")

                seg_audio_path, _ = await tts_engine.synthesize(
                    text=text,
                    voice_id=main_char.get("voice_id", "id-ID-GadisNeural"),
                    output_path=work_dir / f"film_{idx:03d}.mp3",
                )
                aud_seg = load_audio_segment(str(seg_audio_path))
                dur = max(2.2, len(aud_seg) / 1000.0)
                full_voice += aud_seg + AudioSegment.silent(duration=300)

                bg_src = Path(sc["background_asset"]) if sc.get("background_asset") else None
                scene_png = work_dir / f"scene_{idx:03d}.png"
                video_gen_engine.build_styled_scene_image(
                    output_path=scene_png,
                    prompt=text,
                    visual_style=style,
                    source_image=bg_src,
                    size=(width, height),
                )

                # Composite main consistent character into scene
                if char_img.exists():
                    base_im = Image.open(str(scene_png)).convert("RGBA")
                    cw, ch = int(width * 0.28), int(height * 0.64)
                    c_im = Image.open(str(char_img)).convert("RGBA").resize((cw, ch), Image.Resampling.LANCZOS)
                    base_im.alpha_composite(c_im, (int(width * 0.36), int(height * 0.28)))
                    base_im.convert("RGB").save(str(scene_png), "PNG")

                clip_mp4 = work_dir / f"scene_{idx:03d}.mp4"
                self._render_image_clip(scene_png, clip_mp4, dur + 0.3, width, height, fps=fps, camera_preset=cam_preset)
                clips.append(clip_mp4)

                segments.append(
                    {
                        "speaker": "SPEAKER_1",
                        "text": text,
                        "start": round(cursor, 3),
                        "end": round(cursor + dur, 3),
                    }
                )
                cursor += dur + 0.3

            raw_voice_wav = work_dir / "film_voice.wav"
            full_voice.export(str(raw_voice_wav), format="wav")
            master_audio_path = self._master_audio(
                raw_voice_wav,
                work_dir / "master_audio.wav",
                music_path=music_path,
                normalize=normalize_audio,
                auto_ducking=auto_ducking,
            )
            report(68, "Menyusun kamera & teks...")
            self._concat_clips(clips, raw_video_path)
            if subtitle_enabled and segments:
                ass_path = podcast_audio_engine.generate_ass_subtitles(
                    segments=segments,
                    output_path=work_dir / "subtitles.ass",
                    width=width,
                    height=height,
                    style_mode="cinema",
                    speaker1_color="#FEF08A",
                    font_family=font_family,
                )

        # =====================================================================
        # MODE 4: POTONG KLIP VIRAL (Auto-Clipper 9:16 + Smart Crop + Karaoke)
        # =====================================================================
        elif mode == "clipper":
            report(22, "Menganalisis video untuk format vertikal 9:16...")
            src_video_str = cfg.get("source_video_path", "")
            clip_start = float(cfg.get("clip_start_sec", 0.0))
            clip_duration = float(cfg.get("clip_duration_sec", 20.0))
            focus_mode = cfg.get("focus_position", "center")  # left | center | right

            if src_video_str and Path(src_video_str).exists():
                src_video = Path(src_video_str)
                # Extract audio for subtitle analysis
                extracted_wav = work_dir / "clip_audio.wav"
                run_ffmpeg(
                    [
                        "-ss",
                        f"{clip_start:.2f}",
                        "-t",
                        f"{clip_duration:.2f}",
                        "-i",
                        str(src_video),
                        "-vn",
                        "-acodec",
                        "pcm_s16le",
                        "-ar",
                        "24000",
                        "-ac",
                        "1",
                        str(extracted_wav),
                    ]
                )
                analysis = podcast_audio_engine.analyze_audio(str(extracted_wav))
                segments = analysis["segments"]
                master_audio_path = self._master_audio(
                    extracted_wav,
                    work_dir / "master_audio.wav",
                    music_path=music_path,
                    normalize=normalize_audio,
                    auto_ducking=auto_ducking,
                )

                # Smart 9:16 crop focusing on active speaker position
                crop_x_expr = {
                    "left": "iw*0.08",
                    "right": "iw-ih*9/16-iw*0.08",
                    "center": "(iw-ih*9/16)/2",
                }.get(focus_mode, "(iw-ih*9/16)/2")

                report(55, "Memotong & mengunci wajah pembicara...")
                run_ffmpeg(
                    [
                        "-ss",
                        f"{clip_start:.2f}",
                        "-t",
                        f"{clip_duration:.2f}",
                        "-i",
                        str(src_video),
                        "-vf",
                        f"crop=ih*9/16:ih:{crop_x_expr}:0,scale={width}:{height}:flags=lanczos,fps={fps}",
                        "-an",
                        "-c:v",
                        "libx264",
                        "-preset",
                        "veryfast",
                        "-pix_fmt",
                        "yuv420p",
                        str(raw_video_path),
                    ]
                )
            else:
                # Standalone vertical viral quote/short clip if no source video uploaded yet
                script_text = (
                    scenes[0].get("script_text")
                    if scenes
                    else "Rahasia membuat konten video viral dalam hitungan menit langsung dari komputer Anda!"
                )
                seg_audio, dur = await tts_engine.synthesize(
                    text=script_text,
                    voice_id="id-ID-ArdiNeural",
                    output_path=work_dir / "clip_tts.mp3",
                )
                master_audio_path = self._master_audio(
                    seg_audio,
                    work_dir / "master_audio.wav",
                    music_path=music_path,
                    normalize=normalize_audio,
                    auto_ducking=auto_ducking,
                )
                bg = Path(cfg.get("studio_bg") or str(TEMPLATES_DIR / "studio_klip_tiktok.png"))
                self._render_image_clip(bg, raw_video_path, dur + 0.5, width, height, fps=fps, camera_preset="zoom_pelan")
                segments = [{"speaker": "SPEAKER_1", "text": script_text, "start": 0.0, "end": dur}]

            if subtitle_enabled and segments:
                ass_path = podcast_audio_engine.generate_ass_subtitles(
                    segments=segments,
                    output_path=work_dir / "subtitles.ass",
                    width=width,
                    height=height,
                    style_mode="karaoke_viral",
                    highlight_color=cfg.get("highlight_color", "#FACC15"),
                    font_family=font_family,
                )

        # =====================================================================
        # FINAL COMMERCIAL MASTERING: Brand Kit + Subtitles + Intro/Outro
        # =====================================================================
        report(80, "Memasang teks, logo merek & kualitas audio...")
        branded_video = work_dir / "branded_main.mp4"
        self._apply_brand_and_subtitles(
            video_in=raw_video_path,
            audio_in=master_audio_path,
            output_out=branded_video,
            brand_kit=brand_kit,
            ass_path=ass_path,
            width=width,
            height=height,
            fps=fps,
        )

        report(92, "Menyusun hasil akhir video MP4...")
        safe_name = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in project["name"])[:48]
        final_output = dirs["renders"] / f"{safe_name}_{uuid.uuid4().hex[:6]}.mp4"
        self._stitch_intro_outro(
            main_video=branded_video,
            output_final=final_output,
            brand_kit=brand_kit,
            width=width,
            height=height,
            fps=fps,
        )

        report(100, "Video siap!")
        return final_output


render_engine = RenderEngine()
