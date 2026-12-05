"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { useStudioStore } from "@/store/studioStore";
import { Navbar } from "@/components/Navbar";
import { HomeDashboard } from "@/components/HomeDashboard";
import { StudioWorkspace } from "@/components/StudioWorkspace";
import { BrandKitPage } from "@/components/BrandKitPage";
import { CharacterLibraryPage } from "@/components/CharacterLibraryPage";
import { AiSettingsPage } from "@/components/AiSettingsPage";
import { GuidePage } from "@/components/GuidePage";

export default function HomePage() {
  const { activePage, toast, clearToast, loadInitialData } = useStudioStore();

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  return (
    <div className="min-h-screen flex flex-col bg-studio-bg text-slate-100">
      <Navbar />

      <main className="flex-1 pb-16">
        {activePage === "home" && <HomeDashboard />}
        {activePage === "studio" && <StudioWorkspace />}
        {activePage === "brand_kit" && <BrandKitPage />}
        {activePage === "characters" && <CharacterLibraryPage />}
        {activePage === "settings" && <AiSettingsPage />}
        {activePage === "guide" && <GuidePage />}
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md">
          <div
            className={`rounded-2xl border px-4 py-3 shadow-2xl flex items-start gap-3 text-sm ${
              toast.type === "error"
                ? "bg-rose-950/95 border-rose-500/50 text-rose-100"
                : toast.type === "success"
                ? "bg-emerald-950/95 border-emerald-500/50 text-emerald-100"
                : "bg-slate-900/95 border-indigo-500/50 text-slate-100"
            }`}
          >
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={clearToast}
              className="text-white/60 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
