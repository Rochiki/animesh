"use client";

import {
  Clapperboard,
  Home,
  Palette,
  Users,
  Sliders,
  Sparkles,
  Layers,
  BookOpen,
} from "lucide-react";
import { useStudioStore, type ActivePage } from "@/store/studioStore";

export function Navbar() {
  const { activePage, setActivePage, activeProject, proMode, toggleProMode } =
    useStudioStore();

  const navItems: { id: ActivePage; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: "Beranda", icon: <Home className="w-4 h-4" /> },
    { id: "brand_kit", label: "Identitas Merek", icon: <Palette className="w-4 h-4" /> },
    { id: "characters", label: "Karakter Saya", icon: <Users className="w-4 h-4" /> },
    { id: "settings", label: "Pengaturan AI", icon: <Sliders className="w-4 h-4" /> },
    { id: "guide", label: "Panduan", icon: <BookOpen className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-studio-border bg-studio-bg/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActivePage("home")}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-amber-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Clapperboard className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-base tracking-tight text-white leading-none">
              Studio Video AI
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              100% Lokal di Komputer Anda
            </div>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1 bg-studio-surface p-1 rounded-xl border border-studio-border">
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-300 hover:text-white hover:bg-studio-card"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {activePage === "studio" && activeProject && (
            <button
              type="button"
              onClick={toggleProMode}
              title="Buka tampilan Timeline Multi-Track untuk pengaturan detail"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                proMode
                  ? "bg-amber-500/20 border-amber-400/60 text-amber-200"
                  : "bg-studio-surface border-studio-border text-slate-300 hover:border-indigo-400"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Mode Pro: {proMode ? "Aktif" : "Mati"}
            </button>
          )}
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            Siap Lokal
          </span>
        </div>
      </div>
    </header>
  );
}
