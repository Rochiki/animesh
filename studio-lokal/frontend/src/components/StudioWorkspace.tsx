"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Mic,
  Music,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import { useStudioStore } from "@/store/studioStore";
import { HelpTip } from "@/components/HelpTip";
import { LiveCanvasPreview } from "@/components/LiveCanvasPreview";
import { ProTimeline } from "@/components/ProTimeline";
import type { ProjectItem, RenderJobState, SceneItem } from "@/types/studio";

const STEPS = [
  { num: 1 as const, label: "1. Mode & Pengaturan" },
  { num: 2 as const, label: "2. Masukkan Bahan" },
  { num: 3 as const, label: "3. Tampilan & Merek" },
  { num: 4 as const, label: "4. Pratinjau & Buat Video" },
];

export function StudioWorkspace() {
  const {
    activeProject,
    activeStep,
    proMode,
    characters,
    brandKits,
    setActivePage,
    setActiveStep,
    setActiveProjectLocal,
    refreshProjects,
    showToast,
  } = useStudioStore();

  const [project, setProject] = useState<ProjectItem | null>(activeProject);
  const [scenes, setScenes] = useState<SceneItem[]>(activeProject?.scenes || []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [renderJob, setRenderJob] = useState<RenderJobState | null>(null);
  const [showPlayer, setShowPlayer] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (activeProject) {
      setProject(activeProject);
      setScenes(activeProject.scenes || []);
      if (activeProject.last_render_path) {
        setRenderJob({
          id: "last",
          status: "completed",
          progress: 100,
          stage_message: "Video siap!",
          output_path: activeProject.last_render_path,
          error_message: "",
        });
      } else {
        setRenderJob(null);
      }
    }
  }, [activeProject?.id]);

  if (!project) {
    return (
      <div className="max-w-3xl mx-auto p-12 text-center space-y-4">
        <p className="text-slate-300">Belum ada proyek yang dibuka.</p>
        <button
          type="button"
          onClick={() => setActivePage("home")}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  const activeBrandKit =
    brandKits.find((b) => b.id === project.brand_kit_id) || brandKits[0];

  function patchConfig(patch: Record<string, unknown>) {
    setProject((prev) =>
      prev ? { ...prev, config: { ...(prev.config || {}), ...patch } } : prev
    );
  }

  function updateScene(idx: number, patch: Partial<SceneItem>) {
    setScenes((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  }

  function addScene() {
    const nextIdx = scenes.length;
    const defaultSpeaker =
      project?.mode === "podcast"
        ? nextIdx % 2 === 0
          ? "SPEAKER_1"
          : "SPEAKER_2"
        : "SPEAKER_1";
    setScenes((prev) => [
      ...prev,
      {
        order_index: nextIdx,
        title:
          project?.mode === "presenter"
            ? `Slide ${nextIdx + 1}`
            : project?.mode === "film"
            ? `Adegan ${nextIdx + 1}`
            : `Dialog ${nextIdx + 1}`,
        script_text: "",
        speaker_id: defaultSpeaker,
        character_id: "",
        background_asset: "",
        camera_preset: project?.mode === "film" ? "zoom_pelan" : "wide",
        visual_style: project?.config?.visual_style || "pixar_3d",
        duration_sec: 4,
        start_sec: nextIdx * 4,
        end_sec: (nextIdx + 1) * 4,
        audio_path: "",
        video_path: "",
      },
    ]);
  }

  function removeScene(idx: number) {
    setScenes((prev) => prev.filter((_, i) => i !== idx));
  }

  async function saveAll(silent = false): Promise<ProjectItem | null> {
    if (!project) return null;
    setSaving(true);
    try {
      await api.put(`/api/projects/${project.id}`, {
        name: project.name,
        brand_kit_id: project.brand_kit_id,
        aspect_ratio: project.aspect_ratio,
        resolution: project.resolution,
        config: project.config,
      });
      const updated = await api.put<ProjectItem>(
        `/api/projects/${project.id}/scenes`,
        { scenes }
      );
      setProject(updated);
      setScenes(updated.scenes || []);
      setActiveProjectLocal(updated);
      await refreshProjects();
      if (!silent) showToast("success", "Perubahan proyek tersimpan di komputer.");
      return updated;
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function uploadProjectFile(file: File): Promise<string | null> {
    if (!project) return null;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("category", "project");
      form.append("project_id", project.id);
      const res = await api.post<{ path: string; original_name: string }>(
        "/api/assets/upload",
        form
      );
      return res.path;
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal mengunggah file."
      );
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function handleUploadPodcastAudio(file: File) {
    if (!project) return;
    const uploadedPath = await uploadProjectFile(file);
    if (!uploadedPath) return;

    setAnalyzing(true);
    showToast("info", "Memisahkan suara pembicara & menyusun teks otomatis...");
    try {
      await api.post("/api/podcast/analyze", {
        project_id: project.id,
        audio_path: uploadedPath,
        language: "id",
      });
      const refreshed = await api.get<ProjectItem>(`/api/projects/${project.id}`);
      setProject(refreshed);
      setScenes(refreshed.scenes || []);
      setActiveProjectLocal(refreshed);
      showToast(
        "success",
        `Audio berhasil dianalisis! Ditemukan ${refreshed.scenes?.length || 0} bagian percakapan.`
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal memisahkan suara podcast."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSynthesizePodcastScript() {
    if (!project) return;
    const validLines = scenes
      .filter((s) => s.script_text.trim().length > 0)
      .map((s) => ({
        speaker: s.speaker_id === "SPEAKER_2" ? "SPEAKER_2" : "SPEAKER_1",
        text: s.script_text.trim(),
      }));
    if (validLines.length === 0) {
      showToast("error", "Silakan isi minimal 1 baris dialog terlebih dahulu.");
      return;
    }
    const hostA = characters.find((c) => c.id === (project.config?.host_a_id || "char-raka"));
    const hostB = characters.find((c) => c.id === (project.config?.host_b_id || "char-nadia"));

    setAnalyzing(true);
    try {
      await api.post("/api/podcast/synthesize-script", {
        project_id: project.id,
        host_a_voice: hostA?.voice_id || "id-ID-ArdiNeural",
        host_b_voice: hostB?.voice_id || "id-ID-GadisNeural",
        lines: validLines,
      });
      const refreshed = await api.get<ProjectItem>(`/api/projects/${project.id}`);
      setProject(refreshed);
      setScenes(refreshed.scenes || []);
      setActiveProjectLocal(refreshed);
      showToast("success", "Suara percakapan 2 pembawa acara berhasil dibuat!");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membuat suara percakapan."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleStartRender() {
    const saved = await saveAll(true);
    if (!saved) return;

    setShowPlayer(false);
    setRenderJob({
      id: "starting",
      status: "queued",
      progress: 5,
      stage_message: "Menyiapkan studio & bahan video...",
      output_path: "",
      error_message: "",
    });

    try {
      const job = await api.post<RenderJobState>("/api/render/start", {
        project_id: saved.id,
        resolution: saved.resolution,
        aspect_ratio: saved.aspect_ratio,
      });
      setRenderJob(job);

      esRef.current?.close();
      const es = new EventSource(`${api.baseUrl}/api/render/${job.id}/stream`);
      esRef.current = es;
      es.onmessage = (ev) => {
        try {
          const data: RenderJobState = JSON.parse(ev.data);
          setRenderJob(data);
          if (data.status === "completed") {
            es.close();
            setShowPlayer(true);
            refreshProjects();
            showToast("success", "Video Anda sudah selesai dan siap diputar!");
          } else if (data.status === "failed") {
            es.close();
            showToast("error", data.error_message || "Pembuatan video gagal.");
          }
        } catch {
          // ignore malformed chunk
        }
      };
      es.onerror = () => {
        es.close();
        // Fallback polling if SSE connection drops
        const poll = setInterval(async () => {
          try {
            const st = await api.get<RenderJobState>(`/api/render/${job.id}`);
            setRenderJob(st);
            if (st.status === "completed") {
              clearInterval(poll);
              setShowPlayer(true);
              refreshProjects();
              showToast("success", "Video Anda sudah selesai dan siap diputar!");
            } else if (st.status === "failed") {
              clearInterval(poll);
              showToast("error", st.error_message || "Pembuatan video gagal.");
            }
          } catch {
            clearInterval(poll);
          }
        }, 1200);
      };
    } catch (err) {
      setRenderJob(null);
      showToast(
        "error",
        err instanceof Error ? err.message : "Tidak dapat memulai pembuatan video."
      );
    }
  }

  async function handleOpenOutputFolder() {
    if (!renderJob?.output_path) return;
    try {
      await api.post("/api/assets/open-folder", { path: renderJob.output_path });
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membuka folder hasil."
      );
    }
  }

  const isRendering =
    renderJob?.status === "queued" || renderJob?.status === "processing";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Bar: Back + Project Title + Save */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActivePage("home")}
            className="p-2 rounded-xl bg-studio-surface border border-studio-border text-slate-300 hover:text-white hover:border-indigo-500 transition-colors"
            title="Kembali ke Beranda"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <input
              type="text"
              value={project.name}
              onChange={(e) => setProject({ ...project, name: e.target.value })}
              className="bg-transparent text-lg sm:text-xl font-bold text-white focus:outline-none focus:border-b border-indigo-500"
            />
            <p className="text-xs text-slate-400">
              Format {project.aspect_ratio} &bull; Kualitas {project.resolution.toUpperCase()}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveAll(false)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-studio-surface hover:bg-studio-card border border-studio-border text-sm font-medium text-white transition-colors disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-indigo-400" />}
          Simpan Proyek
        </button>
      </div>

      {/* 4-Step Guided Stepper */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STEPS.map((st) => {
          const active = activeStep === st.num;
          const done = activeStep > st.num;
          return (
            <button
              key={st.num}
              type="button"
              onClick={() => setActiveStep(st.num)}
              className={`px-4 py-3 rounded-2xl border text-left text-sm font-semibold transition-all flex items-center justify-between ${
                active
                  ? "bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/25"
                  : done
                  ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-200"
                  : "bg-studio-surface border-studio-border text-slate-400 hover:text-white"
              }`}
            >
              <span>{st.label}</span>
              {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Panel */}
        <div className="lg:col-span-7 space-y-5">
          {/* STEP 1 */}
          {activeStep === 1 && (
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">
                Pengaturan Dasar Proyek
              </h2>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300">
                  Nama Proyek Video
                </label>
                <input
                  type="text"
                  value={project.name}
                  onChange={(e) => setProject({ ...project, name: e.target.value })}
                  className="w-full rounded-xl bg-studio-bg border border-studio-border px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center">
                    Ukuran Layar Video
                    <HelpTip text="Pilih 16:9 untuk YouTube/TV, 9:16 untuk TikTok/Reels/Shorts, atau 1:1 untuk Instagram." />
                  </label>
                  <select
                    value={project.aspect_ratio}
                    onChange={(e) => setProject({ ...project, aspect_ratio: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-4 py-2.5 text-sm text-white"
                  >
                    <option value="16:9">Layar Lebar 16:9 (YouTube / Presentasi)</option>
                    <option value="9:16">Vertikal 9:16 (TikTok / Reels / Shorts)</option>
                    <option value="1:1">Persegi 1:1 (Instagram Feed)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center">
                    Kualitas Video
                    <HelpTip text="Full HD 1080p tajam dan cepat dibuat. Pilih 4K untuk kualitas layar super besar." />
                  </label>
                  <select
                    value={project.resolution}
                    onChange={(e) => setProject({ ...project, resolution: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-4 py-2.5 text-sm text-white"
                  >
                    <option value="1080p">Full HD (1080p) — Cepat &amp; Tajam</option>
                    <option value="4k">Ultra HD (4K) — Kualitas Maksimal</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: MASUKKAN BAHAN (Per Mode) */}
          {activeStep === 2 && project.mode === "podcast" && (
            <div className="space-y-5">
              {/* Upload Audio NotebookLM */}
              <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/10 to-studio-surface p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-white flex items-center">
                      <Mic className="w-5 h-5 text-amber-400 mr-2" />
                      Unggah Audio Podcast (Siap NotebookLM!)
                      <HelpTip text="Tarik atau pilih 1 file rekaman podcast (.mp3 atau .wav). Sistem otomatis memisahkan Pembicara 1 & Pembicara 2 dan mengatur pindah kamera." />
                    </h2>
                    <p className="text-xs text-slate-300 mt-1">
                      Atau langsung tulis naskah percakapan 2 orang di bawah jika belum punya rekaman.
                    </p>
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center border-2 border-dashed border-amber-500/40 hover:border-amber-400 rounded-2xl p-6 cursor-pointer bg-studio-bg/50 transition-colors">
                  {uploading || analyzing ? (
                    <div className="flex items-center gap-2 text-amber-300 text-sm font-medium">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {uploading
                        ? "Mengunggah rekaman audio..."
                        : "Memisahkan suara Pembicara 1 & 2..."}
                    </div>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-amber-400 mb-2" />
                      <span className="text-sm font-semibold text-white">
                        Klik untuk Unggah Audio Podcast (.mp3 / .wav)
                      </span>
                      <span className="text-xs text-slate-400 mt-1">
                        {project.config?.podcast_audio_path
                          ? "Audio podcast sudah terpasang (klik untuk mengganti)"
                          : "Cocok untuk audio NotebookLM, rekaman Zoom, atau HP"}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPodcastAudio(f);
                    }}
                  />
                </label>

                {/* Pilih 2 Pembawa Acara */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-sky-300">
                      Pilih Pembawa Acara 1 (Kiri)
                    </label>
                    <select
                      value={project.config?.host_a_id || "char-raka"}
                      onChange={(e) => patchConfig({ host_a_id: e.target.value })}
                      className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                    >
                      {characters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-pink-300">
                      Pilih Pembawa Acara 2 (Kanan)
                    </label>
                    <select
                      value={project.config?.host_b_id || "char-nadia"}
                      onChange={(e) => patchConfig({ host_b_id: e.target.value })}
                      className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                    >
                      {characters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Naskah 2 Orang */}
              <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-white text-base">
                    Naskah Percakapan &amp; Segmen Pembicara
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={addScene}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs font-medium text-white"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Dialog
                    </button>
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={handleSynthesizePodcastScript}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-60"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Buat Suara Otomatis
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {scenes.map((sc, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-studio-border bg-studio-bg p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={sc.speaker_id || "SPEAKER_1"}
                          onChange={(e) =>
                            updateScene(idx, { speaker_id: e.target.value })
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                            sc.speaker_id === "SPEAKER_2"
                              ? "bg-pink-500/20 border-pink-400/40 text-pink-200"
                              : "bg-sky-500/20 border-sky-400/40 text-sky-200"
                          }`}
                        >
                          <option value="SPEAKER_1">Pembicara 1 (Kiri)</option>
                          <option value="SPEAKER_2">Pembicara 2 (Kanan)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeScene(idx)}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={sc.script_text}
                        onChange={(e) =>
                          updateScene(idx, { script_text: e.target.value })
                        }
                        placeholder="Tulis ucapan pembicara di sini..."
                        className="w-full rounded-lg bg-studio-surface border border-studio-border px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeStep === 2 && project.mode === "presenter" && (
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">
                Atur Presenter &amp; Slide Presentasi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Pilih Pembawa Acara / Presenter
                  </label>
                  <select
                    value={project.config?.presenter_id || "char-bima"}
                    onChange={(e) => patchConfig({ presenter_id: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  >
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center">
                    Tata Letak Presenter
                    <HelpTip text="Pilih posisi presenter: Layar Penuh, Lingkaran di Pojok (seperti Loom), atau Bagi Dua Kiri-Kanan." />
                  </label>
                  <select
                    value={project.config?.layout || "split_screen"}
                    onChange={(e) => patchConfig({ layout: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  >
                    <option value="split_screen">Bagi Dua Kiri-Kanan (Slide + Presenter)</option>
                    <option value="corner_circle">Lingkaran di Pojok (Ala Loom)</option>
                    <option value="fullscreen">Layar Penuh (Fokus Presenter)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <h3 className="font-semibold text-white text-sm">Daftar Slide &amp; Penjelasan</h3>
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Slide
                </button>
              </div>

              <div className="space-y-3">
                {scenes.map((sc, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => updateScene(idx, { title: e.target.value })}
                        className="bg-transparent font-semibold text-sm text-white focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-studio-card hover:bg-indigo-600/30 text-xs text-indigo-200 border border-studio-border">
                          {sc.background_asset ? "Ganti Gambar Slide" : "Unggah Gambar Slide"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                const p = await uploadProjectFile(f);
                                if (p) updateScene(idx, { background_asset: p });
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => removeScene(idx)}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={sc.script_text}
                      onChange={(e) => updateScene(idx, { script_text: e.target.value })}
                      placeholder="Tulis penjelasan yang akan dibacakan presenter untuk slide ini..."
                      className="w-full rounded-lg bg-studio-surface border border-studio-border px-3 py-2 text-sm text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeStep === 2 && project.mode === "film" && (
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">
                Karakter Utama &amp; Kartu Adegan Cerita
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center">
                    Kunci Karakter Utama
                    <HelpTip text="Karakter ini akan tetap konsisten tampil dari adegan pertama sampai akhir." />
                  </label>
                  <select
                    value={project.config?.main_character_id || "char-kira"}
                    onChange={(e) => patchConfig({ main_character_id: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  >
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.style})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Gaya Visual Film
                  </label>
                  <select
                    value={project.config?.visual_style || "pixar_3d"}
                    onChange={(e) => patchConfig({ visual_style: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  >
                    <option value="pixar_3d">Animasi 3D ala Pixar</option>
                    <option value="anime">Anime Jepang</option>
                    <option value="cinematic">Sinematik Realistis</option>
                    <option value="documentary">Dokumenter</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <h3 className="font-semibold text-white text-sm">Kartu Adegan Visual</h3>
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Adegan
                </button>
              </div>

              <div className="space-y-3">
                {scenes.map((sc, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => updateScene(idx, { title: e.target.value })}
                        className="bg-transparent font-semibold text-sm text-white focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <select
                          value={sc.camera_preset || "zoom_pelan"}
                          onChange={(e) => updateScene(idx, { camera_preset: e.target.value })}
                          className="rounded-lg bg-studio-surface border border-studio-border px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="zoom_pelan">Kamera: Zoom Pelan</option>
                          <option value="geser_kiri_kanan">Kamera: Geser Kiri-Kanan</option>
                          <option value="dramatis">Kamera: Dramatis</option>
                          <option value="statis">Kamera: Diam</option>
                        </select>
                        <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-studio-card text-xs text-purple-200 border border-studio-border">
                          {sc.background_asset ? "Ganti Latar" : "Unggah Latar"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                const p = await uploadProjectFile(f);
                                if (p) updateScene(idx, { background_asset: p });
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => removeScene(idx)}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={sc.script_text}
                      onChange={(e) => updateScene(idx, { script_text: e.target.value })}
                      placeholder="Ceritakan apa yang terjadi dan narasi di adegan ini..."
                      className="w-full rounded-lg bg-studio-surface border border-studio-border px-3 py-2 text-sm text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeStep === 2 && project.mode === "clipper" && (
            <div className="rounded-2xl border border-rose-500/35 bg-studio-surface p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">
                Unggah Video Panjang untuk Dipotong Jadi Klip Viral 9:16
              </h2>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-rose-500/40 hover:border-rose-400 rounded-2xl p-6 cursor-pointer bg-studio-bg/50">
                <Video className="w-7 h-7 text-rose-400 mb-2" />
                <span className="text-sm font-semibold text-white">
                  {project.config?.source_video_path
                    ? "Video sumber sudah terpasang (klik untuk mengganti)"
                    : "Klik untuk Unggah Video (.mp4 / .mov)"}
                </span>
                <span className="text-xs text-slate-400 mt-1">
                  Otomatis diubah ke format vertikal 9:16 + teks karaoke warna-warni
                </span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const p = await uploadProjectFile(f);
                      if (p) {
                        patchConfig({ source_video_path: p });
                        showToast("success", "Video sumber berhasil diunggah!");
                      }
                    }
                  }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Mulai di Detik ke-
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={project.config?.clip_start_sec ?? 0}
                    onChange={(e) =>
                      patchConfig({ clip_start_sec: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Durasi Klip (Detik)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={project.config?.clip_duration_sec ?? 20}
                    onChange={(e) =>
                      patchConfig({ clip_duration_sec: Math.max(5, Number(e.target.value) || 20) })
                    }
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Fokus Wajah Pembicara
                  </label>
                  <select
                    value={project.config?.focus_position || "center"}
                    onChange={(e) => patchConfig({ focus_position: e.target.value })}
                    className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
                  >
                    <option value="center">Tengah Layar</option>
                    <option value="left">Sisi Kiri (Host 1)</option>
                    <option value="right">Sisi Kanan (Host 2)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: ATUR TAMPILAN & BRAND */}
          {activeStep === 3 && (
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">
                Atur Tampilan, Musik &amp; Identitas Merek
              </h2>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center">
                  Pilih Identitas Merek (Brand Kit)
                  <HelpTip text="Logo, warna, huruf, serta video Intro & Outro dari Brand Kit akan terpasang otomatis di video ini." />
                </label>
                <select
                  value={project.brand_kit_id || "brand-default"}
                  onChange={(e) => setProject({ ...project, brand_kit_id: e.target.value })}
                  className="w-full rounded-xl bg-studio-bg border border-studio-border px-4 py-2.5 text-sm text-white"
                >
                  {brandKits.map((bk) => (
                    <option key={bk.id} value={bk.id}>
                      {bk.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-bg p-3.5 cursor-pointer">
                  <span className="text-sm text-slate-200">
                    Tampilkan Teks Percakapan (Subtitle)
                  </span>
                  <input
                    type="checkbox"
                    checked={project.config?.subtitle_enabled !== false}
                    onChange={(e) => patchConfig({ subtitle_enabled: e.target.checked })}
                    className="w-4 h-4 accent-indigo-500"
                  />
                </label>

                {project.mode === "podcast" && (
                  <label className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-bg p-3.5 cursor-pointer">
                    <span className="text-sm text-slate-200">
                      Pindah Kamera Otomatis
                    </span>
                    <input
                      type="checkbox"
                      checked={project.config?.auto_multicam !== false}
                      onChange={(e) => patchConfig({ auto_multicam: e.target.checked })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                )}

                <label className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-bg p-3.5 cursor-pointer">
                  <span className="text-sm text-slate-200 flex items-center">
                    Rapikan Volume Suara Otomatis
                    <HelpTip text="Menyeimbangkan volume suara agar terdengar jernih dan nyaman didengar." />
                  </span>
                  <input
                    type="checkbox"
                    checked={project.config?.audio_normalize !== false}
                    onChange={(e) => patchConfig({ audio_normalize: e.target.checked })}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-bg p-3.5 cursor-pointer">
                  <span className="text-sm text-slate-200 flex items-center">
                    Kecilkan Musik Saat Ada yang Bicara
                    <HelpTip text="Volume musik latar otomatis mengecil saat pembicara bersuara agar dialog tetap jelas." />
                  </span>
                  <input
                    type="checkbox"
                    checked={project.config?.auto_ducking !== false}
                    onChange={(e) => patchConfig({ auto_ducking: e.target.checked })}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>
              </div>

              {/* Musik Latar */}
              <div className="rounded-xl border border-studio-border bg-studio-bg p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Music className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Musik Latar (Opsional)
                    </div>
                    <div className="text-xs text-slate-400">
                      {project.config?.music_path
                        ? "Musik latar sudah terpasang"
                        : "Belum ada musik latar"}
                    </div>
                  </div>
                </div>
                <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs font-semibold text-white">
                  Pilih File Musik (.mp3/.wav)
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const p = await uploadProjectFile(f);
                        if (p) {
                          patchConfig({ music_path: p });
                          showToast("success", "Musik latar berhasil dipasang!");
                        }
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 4: PRATINJAU & BUAT VIDEO */}
          {activeStep === 4 && (
            <div className="rounded-2xl border border-indigo-500/40 bg-studio-surface p-6 space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">
                  Siap Membuat Video Anda?
                </h2>
                <p className="text-sm text-slate-400">
                  Video akan disusun langsung di komputer Anda dalam format MP4 berkualitas {project.resolution.toUpperCase()}.
                </p>
              </div>

              <button
                type="button"
                disabled={isRendering}
                onClick={handleStartRender}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-amber-500 hover:brightness-110 text-white font-bold text-base shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                {isRendering ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Sedang Menyusun Video... ({renderJob?.progress || 0}%)
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Buat Video Sekarang
                  </>
                )}
              </button>

              {renderJob && (
                <div className="rounded-2xl border border-studio-border bg-studio-bg p-5 space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white">
                      {renderJob.stage_message}
                    </span>
                    <span className="font-bold text-indigo-300">
                      {renderJob.progress}%
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-studio-surface overflow-hidden">
                    <div
                      style={{ width: `${renderJob.progress}%` }}
                      className={`h-full transition-all duration-300 rounded-full ${
                        renderJob.status === "failed"
                          ? "bg-rose-500"
                          : renderJob.status === "completed"
                          ? "bg-emerald-500"
                          : "bg-gradient-to-r from-indigo-500 to-amber-400"
                      }`}
                    />
                  </div>

                  {renderJob.status === "failed" && (
                    <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
                      {renderJob.error_message ||
                        "Maaf, terjadi kendala saat menyusun video. Coba periksa kembali bahan yang diunggah."}
                    </p>
                  )}

                  {renderJob.status === "completed" && renderJob.output_path && (
                    <div className="space-y-4 pt-2">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setShowPlayer((p) => !p)}
                          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
                        >
                          <Play className="w-4 h-4" />
                          {showPlayer ? "Sembunyikan Pemutar" : "Putar Video"}
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenOutputFolder}
                          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-white text-sm font-semibold transition-colors"
                        >
                          <FolderOpen className="w-4 h-4 text-amber-400" />
                          Buka Folder Hasil
                        </button>
                      </div>

                      {showPlayer && (
                        <video
                          controls
                          autoPlay
                          src={mediaUrl(renderJob.output_path)}
                          className="w-full rounded-xl border border-studio-border bg-black max-h-[420px]"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={activeStep === 1}
              onClick={() => setActiveStep((activeStep - 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-studio-surface border border-studio-border text-sm font-medium text-slate-300 hover:text-white disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Sebelumnya
            </button>
            {activeStep < 4 && (
              <button
                type="button"
                onClick={async () => {
                  await saveAll(true);
                  setActiveStep((activeStep + 1) as 1 | 2 | 3 | 4);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white"
              >
                Lanjut ke Langkah {activeStep + 1} <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Canvas Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-2xl border border-studio-border bg-studio-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Pratinjau Langsung Studio
              </h3>
              <span className="text-[11px] text-slate-400">
                {project.aspect_ratio}
              </span>
            </div>
            <LiveCanvasPreview
              project={project}
              scenes={scenes}
              characters={characters}
              brandKit={activeBrandKit}
            />
          </div>
        </div>
      </div>

      {/* Mode Pro Multi-Track Timeline */}
      {proMode && (
        <ProTimeline
          project={project}
          scenes={scenes}
          onUpdateScene={updateScene}
        />
      )}
    </div>
  );
}
