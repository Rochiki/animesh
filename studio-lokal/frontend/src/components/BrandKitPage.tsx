"use client";

import { useState } from "react";
import { Palette, Plus, Save, Trash2, Upload, CheckCircle2 } from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import { useStudioStore } from "@/store/studioStore";
import { HelpTip } from "@/components/HelpTip";
import type { BrandKitItem } from "@/types/studio";

export function BrandKitPage() {
  const { brandKits, refreshBrandKits, showToast } = useStudioStore();
  const [selectedId, setSelectedId] = useState<string>(
    brandKits[0]?.id || "brand-default"
  );
  const current =
    brandKits.find((b) => b.id === selectedId) || brandKits[0] || null;

  const [form, setForm] = useState<Partial<BrandKitItem>>({});
  const [saving, setSaving] = useState(false);

  const activeData = current ? { ...current, ...form } : null;

  function selectKit(kit: BrandKitItem) {
    setSelectedId(kit.id);
    setForm({});
  }

  async function handleUpload(file: File, field: "logo_path" | "intro_path" | "outro_path") {
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", "brand_kit");
      const res = await api.post<{ path: string }>("/api/assets/upload", fd);
      setForm((prev) => ({ ...prev, [field]: res.path }));
      showToast("success", "File berhasil diunggah! Jangan lupa klik Simpan Identitas.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengunggah file.");
    }
  }

  async function handleSave() {
    if (!activeData) return;
    setSaving(true);
    try {
      await api.put(`/api/brand-kits/${activeData.id}`, {
        name: activeData.name,
        logo_path: activeData.logo_path,
        logo_position: activeData.logo_position,
        logo_opacity: Number(activeData.logo_opacity),
        primary_color: activeData.primary_color,
        secondary_color: activeData.secondary_color,
        font_family: activeData.font_family,
        intro_path: activeData.intro_path,
        outro_path: activeData.outro_path,
        is_default: Boolean(activeData.is_default),
      });
      await refreshBrandKits();
      setForm({});
      showToast("success", "Identitas Merek berhasil disimpan!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan Brand Kit.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateNew() {
    try {
      const created = await api.post<BrandKitItem>("/api/brand-kits", {
        name: `Merek Baru ${brandKits.length + 1}`,
        primary_color: "#6366F1",
        secondary_color: "#F59E0B",
      });
      await refreshBrandKits();
      selectKit(created);
      showToast("success", "Brand Kit baru berhasil dibuat!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal membuat Brand Kit.");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Hapus Identitas Merek ini?")) return;
    try {
      await api.delete(`/api/brand-kits/${id}`);
      await refreshBrandKits();
      setSelectedId("brand-default");
      setForm({});
      showToast("info", "Identitas Merek dihapus.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Tidak dapat menghapus Brand Kit ini.");
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Palette className="w-6 h-6 text-indigo-400" />
            Identitas Merek (Brand Kit)
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Simpan logo, warna khas, jenis huruf, serta video pembuka (Intro) &amp; penutup (Outro) untuk semua proyek Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white"
        >
          <Plus className="w-4 h-4" /> Tambah Merek Baru
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2.5">
          {brandKits.map((bk) => (
            <div
              key={bk.id}
              onClick={() => selectKit(bk)}
              className={`cursor-pointer rounded-2xl border p-4 transition-all flex items-center justify-between ${
                activeData?.id === bk.id
                  ? "bg-indigo-600/20 border-indigo-400"
                  : "bg-studio-surface border-studio-border hover:border-indigo-500/40"
              }`}
            >
              <div>
                <div className="font-semibold text-white text-sm flex items-center gap-1.5">
                  {bk.name}
                  {bk.is_default === 1 && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <span
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: bk.primary_color }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: bk.secondary_color }}
                  />
                  <span className="text-xs text-slate-400">{bk.font_family}</span>
                </div>
              </div>
              {bk.id !== "brand-default" && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(bk.id);
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {activeData && (
          <div className="lg:col-span-8 rounded-2xl border border-studio-border bg-studio-surface p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Nama Merek</label>
              <input
                type="text"
                value={activeData.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl bg-studio-bg border border-studio-border px-4 py-2.5 text-sm text-white"
              />
            </div>

            {/* Logo Upload & Position */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-300 flex items-center">
                  Logo / Watermark
                  <HelpTip text="Gunakan gambar PNG transparan agar logo terlihat rapi di sudut video." />
                </div>
                {activeData.logo_path && (
                  <img
                    src={mediaUrl(activeData.logo_path)}
                    alt="Logo"
                    className="h-14 object-contain bg-slate-900 rounded-lg p-2"
                  />
                )}
                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-2 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs font-semibold text-white">
                  <Upload className="w-3.5 h-3.5" />
                  {activeData.logo_path ? "Ganti Logo" : "Unggah Logo (.png)"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, "logo_path");
                    }}
                  />
                </label>
              </div>

              <div className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Posisi Logo</label>
                  <select
                    value={activeData.logo_position}
                    onChange={(e) => setForm({ ...form, logo_position: e.target.value })}
                    className="w-full rounded-lg bg-studio-surface border border-studio-border px-3 py-2 text-xs text-white"
                  >
                    <option value="top-right">Pojok Kanan Atas</option>
                    <option value="top-left">Pojok Kiri Atas</option>
                    <option value="bottom-right">Pojok Kanan Bawah</option>
                    <option value="bottom-left">Pojok Kiri Bawah</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Transparansi Logo: {Math.round(Number(activeData.logo_opacity) * 100)}%
                  </label>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={activeData.logo_opacity}
                    onChange={(e) =>
                      setForm({ ...form, logo_opacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Colors & Font */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Warna Utama</label>
                <input
                  type="color"
                  value={activeData.primary_color}
                  onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                  className="w-full h-10 rounded-xl bg-studio-bg border border-studio-border p-1 cursor-pointer"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Warna Aksen</label>
                <input
                  type="color"
                  value={activeData.secondary_color}
                  onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                  className="w-full h-10 rounded-xl bg-studio-bg border border-studio-border p-1 cursor-pointer"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Jenis Huruf (Font)</label>
                <select
                  value={activeData.font_family}
                  onChange={(e) => setForm({ ...form, font_family: e.target.value })}
                  className="w-full h-10 rounded-xl bg-studio-bg border border-studio-border px-3 text-sm text-white"
                >
                  <option value="Arial">Arial (Bersih &amp; Modern)</option>
                  <option value="Helvetica">Helvetica (Profesional)</option>
                  <option value="Impact">Impact (Tebal &amp; Viral)</option>
                  <option value="Georgia">Georgia (Elegan)</option>
                </select>
              </div>
            </div>

            {/* Intro & Outro */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-300">Video Pembuka (Intro)</div>
                <div className="text-[11px] text-slate-400">
                  {activeData.intro_path ? "Video Intro terpasang" : "Opsional (.mp4)"}
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg bg-studio-card text-xs text-white border border-studio-border">
                  <Upload className="w-3.5 h-3.5" /> Unggah Video Intro
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, "intro_path");
                    }}
                  />
                </label>
              </div>
              <div className="rounded-xl border border-studio-border bg-studio-bg p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-300">Video Penutup (Outro)</div>
                <div className="text-[11px] text-slate-400">
                  {activeData.outro_path ? "Video Outro terpasang" : "Opsional (.mp4)"}
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg bg-studio-card text-xs text-white border border-studio-border">
                  <Upload className="w-3.5 h-3.5" /> Unggah Video Outro
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, "outro_path");
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeData.is_default)}
                  onChange={(e) => setForm({ ...form, is_default: e.target.checked ? 1 : 0 })}
                  className="w-4 h-4 accent-indigo-500"
                />
                Jadikan Identitas Merek Utama
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white disabled:opacity-60"
              >
                <Save className="w-4 h-4" /> Simpan Identitas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
