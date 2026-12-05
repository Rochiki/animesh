import { create } from "zustand";
import { api } from "@/lib/api";
import type {
  BrandKitItem,
  CharacterItem,
  ProjectItem,
  TemplateItem,
  VoiceItem,
} from "@/types/studio";

export type ActivePage = "home" | "studio" | "brand_kit" | "characters" | "settings" | "guide";

interface StudioState {
  activePage: ActivePage;
  activeProject: ProjectItem | null;
  activeStep: 1 | 2 | 3 | 4;
  proMode: boolean;

  templates: TemplateItem[];
  projects: ProjectItem[];
  characters: CharacterItem[];
  brandKits: BrandKitItem[];
  voices: VoiceItem[];
  loading: boolean;
  toast: { type: "success" | "error" | "info"; text: string } | null;

  setActivePage: (page: ActivePage) => void;
  setActiveStep: (step: 1 | 2 | 3 | 4) => void;
  toggleProMode: () => void;
  showToast: (type: "success" | "error" | "info", text: string) => void;
  clearToast: () => void;

  loadInitialData: () => Promise<void>;
  openProject: (projectId: string, step?: 1 | 2 | 3 | 4) => Promise<void>;
  setActiveProjectLocal: (proj: ProjectItem) => void;
  refreshProjects: () => Promise<void>;
  refreshBrandKits: () => Promise<void>;
  refreshCharacters: () => Promise<void>;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  activePage: "home",
  activeProject: null,
  activeStep: 1,
  proMode: false,

  templates: [],
  projects: [],
  characters: [],
  brandKits: [],
  voices: [],
  loading: false,
  toast: null,

  setActivePage: (page) => set({ activePage: page }),
  setActiveStep: (step) => set({ activeStep: step }),
  toggleProMode: () => set((s) => ({ proMode: !s.proMode })),
  showToast: (type, text) => {
    set({ toast: { type, text } });
    setTimeout(() => {
      if (get().toast?.text === text) {
        set({ toast: null });
      }
    }, 4500);
  },
  clearToast: () => set({ toast: null }),

  loadInitialData: async () => {
    set({ loading: true });
    try {
      const [templates, projects, characters, brandKits, voices] = await Promise.all([
        api.get<TemplateItem[]>("/api/templates"),
        api.get<ProjectItem[]>("/api/projects"),
        api.get<CharacterItem[]>("/api/characters"),
        api.get<BrandKitItem[]>("/api/brand-kits"),
        api.get<VoiceItem[]>("/api/characters/voices"),
      ]);
      set({ templates, projects, characters, brandKits, voices, loading: false });
    } catch (err) {
      set({ loading: false });
      get().showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Mesin studio lokal belum terhubung. Pastikan server lokal sudah berjalan."
      );
    }
  },

  openProject: async (projectId, step = 2) => {
    try {
      const proj = await api.get<ProjectItem>(`/api/projects/${projectId}`);
      set({ activeProject: proj, activePage: "studio", activeStep: step });
    } catch (err) {
      get().showToast(
        "error",
        err instanceof Error ? err.message : "Gagal membuka proyek."
      );
    }
  },

  setActiveProjectLocal: (proj) => set({ activeProject: proj }),

  refreshProjects: async () => {
    try {
      const projects = await api.get<ProjectItem[]>("/api/projects");
      set({ projects });
    } catch {
      // ignore
    }
  },

  refreshBrandKits: async () => {
    try {
      const brandKits = await api.get<BrandKitItem[]>("/api/brand-kits");
      set({ brandKits });
    } catch {
      // ignore
    }
  },

  refreshCharacters: async () => {
    try {
      const characters = await api.get<CharacterItem[]>("/api/characters");
      set({ characters });
    } catch {
      // ignore
    }
  },
}));
