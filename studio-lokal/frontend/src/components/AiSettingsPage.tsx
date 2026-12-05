"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Save, Sliders } from "lucide-react";
import { api } from "@/lib/api";
import { useStudioStore } from "@/store/studioStore";
import { HelpTip } from "@/components/HelpTip";

export function AiSettingsPage() {
  const { showToast } = useStudioStore();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [workspaceDir, setWorkspaceDir] = useState("");
  const [videoEngineOk, setVideoEngineOk] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{
        settings: Record<string, string>;
        workspace_dir: string;
        system: { video_engine: { available: boolean } };
      }>("/api/settings")
      .then((res) => {
        setSettings(res.settings || {});
        setWorkspaceDir(res.workspace_dir || "");
        setVideoEngineOk(Boolean(res.system?.video_engine?.available));
      })
      .catch(() => {
        showToast("error", "Gagal memuat pengaturan mesin AI.");
      });
  }, [showToast]);

  function setField(key: string, value: string) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await api.put("/api/settings", { settings });
      showToast("success", "Pengaturan AI berhasil disimpan ke komputer Anda!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Sliders className="w-6 h-6 text-indigo-400" />
            Pengaturan Mesin AI &amp; Upgrade Kualitas
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Mode bawaan sudah langsung aktif tanpa perlu kartu grafis mahal. Anda bisa beralih ke mesin AI lanjutan kapan saja.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white disabled:opacity-60"
        >
          <Save className="w-4 h-4" /> Simpan Pengaturan
        </button>
      </div>

      {/* Status Sistem */}
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm text-emerald-200 font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          Mesin Pengolah Video Lokal: {videoEngineOk ? "Siap Digunakan" : "Perlu Diperiksa"}
        </div>
        <span className="text-xs text-slate-300">
          Folder Penyimpanan: <span className="text-white font-medium">{workspaceDir}</span>
        </span>
      </div>

      <div className="space-y-5">
        {/* 1. Mesin Suara */}
        <div className="rounded-2xl border border-studio-border bg-studio-surface p-5 space-y-4">
          <h2 className="font-bold text-white text-base flex items-center">
            1. Mesin Suara &amp; Kloning Suara
            <HelpTip text="Edge-TTS gratis dan langsung jalan dengan suara bahasa Indonesia yang natural. Pilih Coqui XTTS atau ElevenLabs jika ingin kloning suara khusus." />
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Pilihan Mesin Suara</label>
              <select
                value={settings.TTS_PROVIDER || "edge_tts"}
                onChange={(e) => setField("TTS_PROVIDER", e.target.value)}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              >
                <option value="edge_tts">Bawaan Gratis (Edge-TTS Natural)</option>
                <option value="coqui_xtts">Kloning Suara Lokal (Coqui XTTS-v2)</option>
                <option value="elevenlabs">Kualitas Studio Premium (ElevenLabs)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Kunci ElevenLabs (Opsional)</label>
              <input
                type="password"
                value={settings.ELEVENLABS_API_KEY || ""}
                onChange={(e) => setField("ELEVENLABS_API_KEY", e.target.value)}
                placeholder="Isi jika memilih ElevenLabs"
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* 2. Mesin Pemisah Pembicara Podcast */}
        <div className="rounded-2xl border border-studio-border bg-studio-surface p-5 space-y-4">
          <h2 className="font-bold text-white text-base">
            2. Mesin Analisis Podcast &amp; Teks Otomatis
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Pemisah Pembicara 1 vs 2</label>
              <select
                value={settings.DIARIZATION_PROVIDER || "acoustic_fallback"}
                onChange={(e) => setField("DIARIZATION_PROVIDER", e.target.value)}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              >
                <option value="acoustic_fallback">Otomatis Cepat (Tanpa Token)</option>
                <option value="pyannote">Akurasi Tinggi (Pyannote AI)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Token HuggingFace (Jika pakai Pyannote)</label>
              <input
                type="password"
                value={settings.HUGGINGFACE_TOKEN || ""}
                onChange={(e) => setField("HUGGINGFACE_TOKEN", e.target.value)}
                placeholder="Opsional"
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* 3. Lip-Sync & Adegan Film */}
        <div className="rounded-2xl border border-studio-border bg-studio-surface p-5 space-y-4">
          <h2 className="font-bold text-white text-base">
            3. Mesin Gerak Bibir (Lip-Sync) &amp; Pembuat Adegan Film
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Mesin Gerak Bibir Karakter</label>
              <select
                value={settings.LIPSYNC_PROVIDER || "builtin_ffmpeg"}
                onChange={(e) => setField("LIPSYNC_PROVIDER", e.target.value)}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              >
                <option value="builtin_ffmpeg">Bawaan Ringan (Langsung Jalan)</option>
                <option value="musetalk">MuseTalk Lokal (GPU)</option>
                <option value="liveportrait">LivePortrait Lokal (GPU)</option>
                <option value="sadtalker">SadTalker Lokal (GPU)</option>
                <option value="comfyui">ComfyUI Lokal</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-300">Mesin Pembuat Adegan Film</label>
              <select
                value={settings.VIDEO_GEN_PROVIDER || "builtin_procedural"}
                onChange={(e) => setField("VIDEO_GEN_PROVIDER", e.target.value)}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              >
                <option value="builtin_procedural">Bawaan Cepat (Kamera Sinematik)</option>
                <option value="comfyui">ComfyUI Lokal (GPU)</option>
                <option value="kling">Kling AI</option>
                <option value="runway">Runway Gen-3</option>
                <option value="luma">Luma Dream Machine</option>
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs text-slate-300">
                Alamat Server Lokal ComfyUI / Lip-Sync (Opsional)
              </label>
              <input
                type="text"
                value={settings.COMFYUI_API_URL || "http://127.0.0.1:8188"}
                onChange={(e) => {
                  setField("COMFYUI_API_URL", e.target.value);
                  setField("LIPSYNC_API_URL", e.target.value);
                }}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
