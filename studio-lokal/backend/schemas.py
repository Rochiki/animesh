from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    mode: str = Field(..., pattern="^(podcast|presenter|film|clipper)$")
    template_id: str = ""
    brand_kit_id: str = "brand-default"
    aspect_ratio: str = "16:9"
    resolution: str = "1080p"
    config: Dict[str, Any] = Field(default_factory=dict)


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    brand_kit_id: Optional[str] = None
    aspect_ratio: Optional[str] = None
    resolution: Optional[str] = None
    config: Optional[Dict[str, Any]] = None
    status: Optional[str] = None


class SceneItem(BaseModel):
    id: Optional[str] = None
    order_index: int = 0
    title: str = ""
    script_text: str = ""
    speaker_id: str = "SPEAKER_1"
    character_id: str = ""
    background_asset: str = ""
    camera_preset: str = "wide"
    visual_style: str = "cinematic"
    duration_sec: float = 4.0
    start_sec: float = 0.0
    end_sec: float = 4.0
    audio_path: str = ""
    video_path: str = ""
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ScenesBulkUpdate(BaseModel):
    scenes: List[SceneItem]


class BrandKitCreate(BaseModel):
    name: str
    logo_path: str = ""
    logo_position: str = "top-right"
    logo_opacity: float = 0.85
    primary_color: str = "#6366F1"
    secondary_color: str = "#F59E0B"
    font_family: str = "Arial"
    intro_path: str = ""
    outro_path: str = ""
    is_default: bool = False


class BrandKitUpdate(BaseModel):
    name: Optional[str] = None
    logo_path: Optional[str] = None
    logo_position: Optional[str] = None
    logo_opacity: Optional[float] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    font_family: Optional[str] = None
    intro_path: Optional[str] = None
    outro_path: Optional[str] = None
    is_default: Optional[bool] = None


class CharacterCreate(BaseModel):
    name: str
    role: str = "Host"
    style: str = "realistic"
    description: str = ""
    image_path: str = ""
    voice_provider: str = "edge_tts"
    voice_id: str = "id-ID-ArdiNeural"


class CharacterUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    style: Optional[str] = None
    description: Optional[str] = None
    image_path: Optional[str] = None
    voice_provider: Optional[str] = None
    voice_id: Optional[str] = None


class PodcastScriptLine(BaseModel):
    speaker: str = Field(..., pattern="^(SPEAKER_1|SPEAKER_2)$")
    text: str = Field(..., min_length=1)


class PodcastScriptRequest(BaseModel):
    project_id: str
    host_a_voice: str = "id-ID-ArdiNeural"
    host_b_voice: str = "id-ID-GadisNeural"
    lines: List[PodcastScriptLine]


class PodcastAnalyzeRequest(BaseModel):
    project_id: str
    audio_path: str
    language: str = "id"


class TTSRequest(BaseModel):
    text: str
    voice_id: str = "id-ID-ArdiNeural"
    project_id: Optional[str] = None


class RenderRequest(BaseModel):
    project_id: str
    resolution: Optional[str] = None
    aspect_ratio: Optional[str] = None


class SettingsUpdate(BaseModel):
    settings: Dict[str, str]
