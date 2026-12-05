"use client";

import { useState } from "react";
import { Plus, Trash2, Upload, Users, Volume2 } from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import { useStudioStore } from "@/store/studioStore";
import { HelpTip } from "@/components/HelpTip";

export function CharacterLibraryPage() {
  const { characters, voices, refreshCharacters, showToast } = useStudioStore();
  const [name, setName] = useState("");
  const [role, setRole] = useState("Pembawa Acara");
  const [style, setStyle] = useState("realistic");
  const [description, setDescription] = useState("");
  const [voiceId, setVoiceId] = useState("id-ID-ArdiNeural");
  const [imagePath, setImagePath] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleUploadPortrait(file: File) {
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", "character");
      const res = await api.post<{ path: string }>("/api/assets/upload", fd);
      setImagePath(res.path);
      showToast("success", "Foto karakter berhasil diunggah!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengunggah foto.");
    }
  }

  async function handleCreateCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      showToast("error", "Silakan isi nama karakter terlebih dahulu.");
      return;
    }
    setCreating(true);
    try {
      await api.post("/api/characters", {
        name: name.trim(),
        role,
        style,
        description,
        image_path: imagePath,
        voice_provider: "edge_tts",
        voice_id: voiceId,
      });
      setName("");
      setDescription("");
      setImagePath("");
      await refreshCharacters();
      showToast("success", "Profil karakter baru berhasil disimpan!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan karakter.");
    } finally {
      setCreating(false);
    }
  }

  async function handlePreviewVoice(vId: string) {
    try {
      const res = await api.post<{ audio_path: string }>("/api/podcast/tts-preview", {
        text: "Halo, ini adalah contoh suara karakter saya di Studio Video AI.",
        voice_id: vId,
      });
      const audio = new Audio(mediaUrl(res.audio_path));
      audio.play();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal memutar contoh suara.");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Hapus karakter ini?")) return;
    try {
      await api.delete(`/api/characters/${id}`);
      await refreshCharacters();
      showToast("info", "Karakter dihapus.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Karakter bawaan tidak dapat dihapus.");
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Users className="w-6 h-6 text-indigo-400" />
          Pustaka Karakter &amp; Kunci Konsistensi Wajah
          <HelpTip text="Simpan foto referensi & ciri fisik karakter agar wajah dan gaya karakter tetap konsisten di Podcast, Presenter, maupun Film." />
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Semua karakter disimpan lokal di komputer Anda dan siap dipakai di semua proyek.
        </p>
      </div>

      {/* Add Character Form */}
      <form
        onSubmit={handleCreateCharacter}
        className="rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-4"
      >
        <h2 className="font-bold text-white text-base">Tambah Karakter Baru</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Nama Karakter (misal: Dimas)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl bg-studio-bg border border-studio-border px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="text"
            placeholder="Peran (Host / Presenter / Tokoh)"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl bg-studio-bg border border-studio-border px-3.5 py-2.5 text-sm text-white"
          />
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="rounded-xl bg-studio-bg border border-studio-border px-3.5 py-2.5 text-sm text-white"
          >
            <option value="realistic">Manusia Realistis</option>
            <option value="3d">Animasi 3D</option>
            <option value="2d">Animasi 2D</option>
            <option value="anime">Anime</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <textarea
            rows={2}
            placeholder="Ciri fisik karakter (warna baju, gaya rambut, usia) untuk menjaga konsistensi di setiap adegan..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-xl bg-studio-bg border border-studio-border px-3.5 py-2.5 text-sm text-white"
          />
          <div className="space-y-2">
            <div className="flex gap-2">
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="flex-1 rounded-xl bg-studio-bg border border-studio-border px-3 py-2 text-sm text-white"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handlePreviewVoice(voiceId)}
                className="px-3 py-2 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs text-white flex items-center gap-1"
              >
                <Volume2 className="w-4 h-4 text-amber-400" /> Tes Suara
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-studio-card border border-studio-border text-xs font-medium text-white">
                <Upload className="w-3.5 h-3.5" />
                {imagePath ? "Foto Terpasang (Ganti)" : "Unggah Foto Karakter (.png/.jpg)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadPortrait(f);
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white disabled:opacity-60"
              >
                <Plus className="w-4 h-4" /> Simpan Karakter
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Character Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {characters.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border border-studio-border bg-studio-surface overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/5] bg-studio-bg flex items-center justify-center overflow-hidden">
              {c.image_path ? (
                <img
                  src={mediaUrl(c.image_path)}
                  alt={c.name}
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <Users className="w-12 h-12 text-slate-600" />
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white text-base">{c.name}</h3>
                  {!c.is_default && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-indigo-300">{c.role}</p>
                <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                  {c.description || "Siap digunakan di semua mode studio."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handlePreviewVoice(c.voice_id)}
                className="w-full py-1.5 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400" /> Dengar Suara
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
