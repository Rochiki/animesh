export type StudioMode = "podcast" | "presenter" | "film" | "clipper";

export interface TemplateItem {
  id: string;
  name: string;
  mode: StudioMode;
  description: string;
  thumbnail_path: string;
  config: Record<string, unknown>;
  is_builtin: number;
}

export interface CharacterItem {
  id: string;
  name: string;
  role: string;
  style: "realistic" | "3d" | "2d" | "anime" | string;
  description: string;
  image_path: string;
  voice_provider: string;
  voice_id: string;
  is_default: number;
  created_at: string;
}

export interface VoiceItem {
  id: string;
  name: string;
  language: string;
  gender: string;
  provider: string;
}

export interface BrandKitItem {
  id: string;
  name: string;
  logo_path: string;
  logo_position: "top-right" | "top-left" | "bottom-right" | "bottom-left" | string;
  logo_opacity: number;
  primary_color: string;
  secondary_color: string;
  font_family: string;
  intro_path: string;
  outro_path: string;
  is_default: number;
  created_at: string;
}

export interface SceneItem {
  id?: string;
  project_id?: string;
  order_index: number;
  title: string;
  script_text: string;
  speaker_id: "SPEAKER_1" | "SPEAKER_2" | string;
  character_id: string;
  background_asset: string;
  camera_preset: string;
  visual_style: string;
  duration_sec: number;
  start_sec: number;
  end_sec: number;
  audio_path: string;
  video_path: string;
  metadata?: Record<string, unknown>;
}

export interface ProjectItem {
  id: string;
  name: string;
  mode: StudioMode;
  template_id: string;
  brand_kit_id: string;
  aspect_ratio: "16:9" | "9:16" | "1:1" | string;
  resolution: "1080p" | "4k" | string;
  config: Record<string, any>;
  status: string;
  last_render_path: string;
  created_at: string;
  updated_at: string;
  scenes?: SceneItem[];
}

export interface RenderJobState {
  id: string;
  status: "queued" | "processing" | "completed" | "failed" | string;
  progress: number;
  stage_message: string;
  output_path: string;
  error_message: string;
}
