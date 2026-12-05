"use client";

import { useState } from "react";
import {
  Mic,
  Presentation,
  Film,
  Scissors,
  Sparkles,
  FolderOpen,
  Trash2,
  ArrowRight,
  PlayCircle,
  Loader2,
} from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import { useStudioStore } from "@/store/studioStore";
import type { ProjectItem, StudioMode } from "@/types/studio";

const MODE_CARDS: {
  mode: StudioMode;
  title: string;
  badge: string;
  desc: string;
  templateId: string;
  aspect: string;
  gradient: string;
  icon: React.ReactNode;
}[] = [
  {
    mode: "podcast",
    title: "Studio Podcast Video",
    badge: "Siap Audio NotebookLM!",
    desc: "Unggah 1 file audio podcast atau tulis naskah 2 orang. Kamera pindah otomatis antar pembawa acara lengkap dengan teks berwarna.",
    templateId: "tpl-podcast-kayu",
    aspect: "16:9",
    gradient: "from-amber-500/20 via-orange-500/10 to-transparent border-amber-500/35",
    icon: <Mic className="w-6 h-6 text-amber-400" />,
  },
  {
    mode: "presenter",
    title: "Presenter & Bisnis",
    badge: "Slide + Pembicara",
    desc: "Ubah slide presentasi atau materi iklan menjadi video profesional dengan pembicara AI (Layar Penuh, Pojok, atau Bagi Dua).",
    templateId: "tpl-presenter-berita",
    aspect: "16:9",
    gradient: "from-sky-500/20 via-indigo-500/10 to-transparent border-sky-500/35",
    icon: <Presentation className="w-6 h-6 text-sky-400" />,
  },
  {
    mode: "film",
    title: "Film & Animasi AI",
    badge: "Storyboard Sinematik",
    desc: "Susun cerita per adegan dengan karakter utama yang konsisten, gaya visual 3D/Anime/Sinematik, dan gerakan kamera halus.",
    templateId: "tpl-film-animasi",
    aspect: "16:9",
    gradient: "from-purple-500/20 via-fuchsia-500/10 to-transparent border-purple-500/35",
    icon: <Film className="w-6 h-6 text-purple-400" />,
  },
  {
    mode: "clipper",
    title: "Potong Klip Viral",
    badge: "TikTok / Reels / Shorts",
    desc: "Ubah video panjang menjadi klip vertikal 9:16 otomatis mengunci wajah pembicara plus teks karaoke warna-warni.",
    templateId: "tpl-klip-tiktok",
    aspect: "9:16",
    gradient: "from-rose-500/20 via-pink-500/10 to-transparent border-rose-500/35",
    icon: <Scissors className="w-6 h-6 text-rose-400" />,
  },
];

const MODE_LABELS: Record<string, string> = {
  podcast: "Podcast Video",
  presenter: "Presenter & Bisnis",
  film: "Film & Animasi",
  clipper: "Klip Viral 9:16",
};

export function HomeDashboard() {
  const { templates, projects, openProject, refreshProjects, showToast, setActivePage } =
    useStudioStore();
  const [creatingKey, setCreatingKey] = useState<string | null>(null);

  async function handleStartMode(
    mode: StudioMode,
    templateId: string,
    defaultTitle: string,
    aspectRatio: string
  ) {
    setCreatingKey(templateId || mode);
    try {
      const created = await api.post<ProjectItem>("/api/projects", {
        name: `${defaultTitle} Baru`,
        mode,
        template_id: templateId,
        brand_kit_id: "brand-default",
        aspect_ratio: aspectRatio,
        resolution: "1080p",
      });
      await refreshProjects();
      await openProject(created.id, 2);
      showToast("success", `Proyek "${created.name}" siap dikerjakan!`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membuat proyek baru."
      );
    } finally {
      setCreatingKey(null);
    }
  }

  async function handleDeleteProject(e: React.MouseEvent, id: string, name: string) {
    e.stopPropagation();
    if (!confirm(`Hapus proyek "${name}" dari komputer Anda?`)) return;
    try {
      await api.delete(`/api/projects/${id}`);
      await refreshProjects();
      showToast("info", `Proyek "${name}" telah dihapus.`);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menghapus proyek.");
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-studio-border bg-gradient-to-br from-indigo-950/70 via-studio-surface to-studio-bg p-8 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Studio Video Lokal — Semua File Tersimpan Aman di Komputer Anda
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Pilih Jenis Video yang Ingin Anda Buat Hari Ini
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Cukup 4 langkah mudah tanpa ribet: pilih mode atau template, masukkan audio atau naskah,
            atur tampilan &amp; logo merek, lalu klik <strong className="text-white">Buat Video Sekarang</strong>.
          </p>
          <button
            type="button"
            onClick={() => setActivePage("guide")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors"
          >
            📖 Baru pertama kali? Baca Panduan Singkat
          </button>
        </div>
      </section>

      {/* 4 Mode Studio Utama */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">4 Mode Studio Utama</h2>
          <span className="text-xs text-slate-400">
            Klik salah satu kartu untuk langsung mulai
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {MODE_CARDS.map((card) => {
            const busy = creatingKey === card.templateId;
            return (
              <button
                key={card.mode}
                type="button"
                disabled={busy}
                onClick={() =>
                  handleStartMode(card.mode, card.templateId, card.title, card.aspect)
                }
                className={`group text-left rounded-2xl border bg-gradient-to-br ${card.gradient} p-6 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-950/50 disabled:opacity-60`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-studio-bg/80 border border-white/10 flex items-center justify-center">
                    {busy ? (
                      <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                    ) : (
                      card.icon
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/10 text-white">
                    {card.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-white group-hover:text-indigo-200 transition-colors">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  {card.desc}
                </p>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 group-hover:gap-2.5 transition-all">
                  Mulai Buat Sekarang <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pustaka Template Siap Pakai */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">
              Pustaka Template Siap Pakai
            </h2>
            <p className="text-sm text-slate-400">
              Langsung ganti teks, foto, atau audio tanpa perlu mulai dari nol.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {templates.map((tpl) => {
            const busy = creatingKey === tpl.id;
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-studio-border bg-studio-surface overflow-hidden flex flex-col hover:border-indigo-500/50 transition-colors"
              >
                <div className="aspect-video bg-studio-bg relative overflow-hidden">
                  {tpl.thumbnail_path && (
                    <img
                      src={mediaUrl(tpl.thumbnail_path)}
                      alt={tpl.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-950/80 text-indigo-200 border border-white/10">
                    {MODE_LABELS[tpl.mode] || tpl.mode}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-white text-sm">{tpl.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleStartMode(
                        tpl.mode,
                        tpl.id,
                        tpl.name.replace("Template ", ""),
                        tpl.mode === "clipper" ? "9:16" : "16:9"
                      )
                    }
                    className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <PlayCircle className="w-3.5 h-3.5" />
                    )}
                    Pakai Template Ini
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Proyek Tersimpan di Komputer */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-indigo-400" />
            Proyek Tersimpan di Komputer Anda
          </h2>
          <span className="text-xs text-slate-400">{projects.length} proyek</span>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-studio-border bg-studio-surface/50 p-10 text-center">
            <p className="text-slate-300 font-medium">
              Belum ada proyek tersimpan.
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Pilih salah satu Mode Studio atau Template di atas untuk mulai membuat video pertama Anda!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                onClick={() => openProject(p.id, 2)}
                className="cursor-pointer rounded-2xl border border-studio-border bg-studio-surface hover:border-indigo-500/60 p-5 transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-500/15 text-indigo-300">
                      {MODE_LABELS[p.mode] || p.mode}
                    </span>
                    <h3 className="mt-1.5 font-semibold text-white text-base">
                      {p.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteProject(e, p.id, p.name)}
                    aria-label="Hapus proyek"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-studio-border/60">
                  <span>
                    {p.aspect_ratio} &bull; {p.resolution.toUpperCase()}
                  </span>
                  <span
                    className={
                      p.status === "rendered"
                        ? "text-emerald-400 font-medium"
                        : "text-slate-400"
                    }
                  >
                    {p.status === "rendered" ? "Video Selesai" : "Draf"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
