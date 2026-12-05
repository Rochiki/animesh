"use client";

import { Layers, Music, Subtitles, User, Video, Volume2 } from "lucide-react";
import type { ProjectItem, SceneItem } from "@/types/studio";

interface ProTimelineProps {
  project: ProjectItem;
  scenes: SceneItem[];
  onUpdateScene: (index: number, patch: Partial<SceneItem>) => void;
}

export function ProTimeline({ project, scenes, onUpdateScene }: ProTimelineProps) {
  const totalDuration = Math.max(
    1,
    scenes.reduce((acc, s) => acc + Math.max(1, Number(s.duration_sec || 3)), 0)
  );

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-studio-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-amber-400" />
          <h3 className="font-bold text-white text-sm">
            Timeline Multi-Track (Mode Pro)
          </h3>
        </div>
        <span className="text-xs text-slate-400">
          Total Perkiraan Durasi: {totalDuration.toFixed(1)} detik &bull; {scenes.length} segmen
        </span>
      </div>

      <div className="space-y-2.5 overflow-x-auto pb-2">
        {/* Track 1: Latar Studio */}
        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Video className="w-3.5 h-3.5 text-indigo-400" /> Latar Studio
          </div>
          <div className="flex-1 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/40 px-3 flex items-center text-xs text-indigo-200 truncate">
            {project.config?.studio_bg ? "Latar Studio Terpasang" : "Latar Bawaan"}
          </div>
        </div>

        {/* Track 2 & 3: Karakter 1 & Karakter 2 */}
        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <User className="w-3.5 h-3.5 text-sky-400" /> Karakter 1
          </div>
          <div className="flex-1 flex gap-1 h-9">
            {scenes.map((sc, i) => {
              const pct = (Math.max(1, sc.duration_sec || 3) / totalDuration) * 100;
              const active = sc.speaker_id !== "SPEAKER_2";
              return (
                <div
                  key={i}
                  style={{ width: `${pct}%` }}
                  className={`rounded-lg px-2 flex items-center justify-between text-[11px] truncate border ${
                    active
                      ? "bg-sky-500/25 border-sky-400/50 text-sky-100"
                      : "bg-studio-bg/60 border-studio-border text-slate-500"
                  }`}
                >
                  <span className="truncate">{active ? sc.title || `Segmen ${i + 1}` : "Mendengarkan"}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <User className="w-3.5 h-3.5 text-pink-400" /> Karakter 2
          </div>
          <div className="flex-1 flex gap-1 h-9">
            {scenes.map((sc, i) => {
              const pct = (Math.max(1, sc.duration_sec || 3) / totalDuration) * 100;
              const active = sc.speaker_id === "SPEAKER_2";
              return (
                <div
                  key={i}
                  style={{ width: `${pct}%` }}
                  className={`rounded-lg px-2 flex items-center justify-between text-[11px] truncate border ${
                    active
                      ? "bg-pink-500/25 border-pink-400/50 text-pink-100"
                      : "bg-studio-bg/60 border-studio-border text-slate-500"
                  }`}
                >
                  <span className="truncate">{active ? sc.title || `Segmen ${i + 1}` : "Mendengarkan"}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 4: Audio Dialog */}
        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> Audio Dialog
          </div>
          <div className="flex-1 flex gap-1 h-9">
            {scenes.map((sc, i) => {
              const pct = (Math.max(1, sc.duration_sec || 3) / totalDuration) * 100;
              return (
                <div
                  key={i}
                  style={{ width: `${pct}%` }}
                  className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2 flex items-center justify-between gap-1 text-[11px] text-emerald-100"
                >
                  <span className="truncate">{(sc.duration_sec || 3).toFixed(1)}d</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step={0.5}
                    value={sc.duration_sec || 3}
                    onChange={(e) =>
                      onUpdateScene(i, { duration_sec: Math.max(1, Number(e.target.value) || 3) })
                    }
                    className="w-12 bg-slate-900/80 border border-emerald-500/30 rounded px-1 py-0.5 text-[10px] text-white"
                    title="Ubah durasi (detik)"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 5: Musik Latar */}
        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Music className="w-3.5 h-3.5 text-amber-400" /> Musik Latar
          </div>
          <div className="flex-1 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 px-3 flex items-center justify-between text-xs text-amber-200">
            <span>
              {project.config?.music_path
                ? "Musik Latar Aktif"
                : "Belum ada musik latar (opsional)"}
            </span>
            <span className="text-[11px] text-amber-300/80">
              {project.config?.auto_ducking !== false
                ? "Volume mengecil otomatis saat bicara"
                : "Volume tetap"}
            </span>
          </div>
        </div>

        {/* Track 6: Subtitle */}
        <div className="flex items-center gap-3 min-w-[640px]">
          <div className="w-32 shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Subtitles className="w-3.5 h-3.5 text-purple-400" /> Teks / Subtitle
          </div>
          <div className="flex-1 flex gap-1 h-8">
            {scenes.map((sc, i) => {
              const pct = (Math.max(1, sc.duration_sec || 3) / totalDuration) * 100;
              return (
                <div
                  key={i}
                  style={{ width: `${pct}%` }}
                  className="rounded-lg bg-purple-500/20 border border-purple-400/40 px-2 flex items-center text-[11px] text-purple-100 truncate"
                >
                  {sc.script_text || "..."}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
