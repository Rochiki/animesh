"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Play, Square } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import type { BrandKitItem, CharacterItem, ProjectItem, SceneItem } from "@/types/studio";

interface LiveCanvasPreviewProps {
  project: ProjectItem;
  scenes: SceneItem[];
  characters: CharacterItem[];
  brandKit?: BrandKitItem;
}

const IMAGE_CACHE = new Map<string, HTMLImageElement | null>();
const INFLIGHT_CACHE = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  if (IMAGE_CACHE.has(src)) {
    return Promise.resolve(IMAGE_CACHE.get(src) ?? null);
  }
  const existing = INFLIGHT_CACHE.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      IMAGE_CACHE.set(src, img);
      INFLIGHT_CACHE.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      IMAGE_CACHE.set(src, null);
      INFLIGHT_CACHE.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  INFLIGHT_CACHE.set(src, promise);
  return promise;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (cur && ctx.measureText(test).width > maxWidth) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function LiveCanvasPreview({
  project,
  scenes,
  characters,
  brandKit,
}: LiveCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewCam, setPreviewCam] = useState<"wide" | "host_a" | "host_b">("wide");
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const isVertical = project.aspect_ratio === "9:16";
  const canvasW = isVertical ? 540 : 960;
  const canvasH = isVertical ? 960 : 540;

  const currentScene = scenes[activeSceneIdx] || scenes[0];

  useEffect(() => {
    if (!isPlaying || scenes.length === 0) return;
    const timer = setInterval(() => {
      setActiveSceneIdx((prev) => {
        const next = (prev + 1) % scenes.length;
        if (project.mode === "podcast") {
          const spk = scenes[next]?.speaker_id;
          setPreviewCam(spk === "SPEAKER_2" ? "host_b" : "host_a");
        }
        return next;
      });
    }, 2400);
    return () => clearInterval(timer);
  }, [isPlaying, scenes, project.mode]);

  useEffect(() => {
    let cancelled = false;

    async function drawFrame() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cfg = project.config || {};
      ctx.clearRect(0, 0, canvasW, canvasH);

      // Base studio backdrop
      const bgPath =
        (project.mode === "film" && currentScene?.background_asset) ||
        cfg.studio_bg ||
        "";
      const bgImg = bgPath ? await loadImage(mediaUrl(bgPath)) : null;
      if (cancelled) return;

      if (bgImg) {
        if (project.mode === "podcast" && previewCam === "host_a") {
          ctx.drawImage(
            bgImg,
            0,
            bgImg.height * 0.05,
            bgImg.width * 0.72,
            bgImg.height * 0.72,
            0,
            0,
            canvasW,
            canvasH
          );
        } else if (project.mode === "podcast" && previewCam === "host_b") {
          ctx.drawImage(
            bgImg,
            bgImg.width * 0.28,
            bgImg.height * 0.05,
            bgImg.width * 0.72,
            bgImg.height * 0.72,
            0,
            0,
            canvasW,
            canvasH
          );
        } else {
          ctx.drawImage(bgImg, 0, 0, canvasW, canvasH);
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
        grad.addColorStop(0, "#1e1b4b");
        grad.addColorStop(1, "#0f172a");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvasW, canvasH);
      }

      // Draw characters by mode
      if (project.mode === "podcast") {
        const hostA = characters.find((c) => c.id === (cfg.host_a_id || "char-raka"));
        const hostB = characters.find((c) => c.id === (cfg.host_b_id || "char-nadia"));
        const [imgA, imgB] = await Promise.all([
          hostA?.image_path ? loadImage(mediaUrl(hostA.image_path)) : Promise.resolve(null),
          hostB?.image_path ? loadImage(mediaUrl(hostB.image_path)) : Promise.resolve(null),
        ]);
        if (cancelled) return;

        if (previewCam === "wide") {
          const cw = canvasW * 0.3;
          const ch = canvasH * 0.68;
          if (imgA) ctx.drawImage(imgA, canvasW * 0.11, canvasH * 0.22, cw, ch);
          if (imgB) ctx.drawImage(imgB, canvasW * 0.59, canvasH * 0.22, cw, ch);
        } else if (previewCam === "host_a" && imgA) {
          const cw = canvasW * 0.44;
          const ch = canvasH * 0.88;
          ctx.drawImage(imgA, (canvasW - cw) / 2, canvasH * 0.1, cw, ch);
        } else if (previewCam === "host_b" && imgB) {
          const cw = canvasW * 0.44;
          const ch = canvasH * 0.88;
          ctx.drawImage(imgB, (canvasW - cw) / 2, canvasH * 0.1, cw, ch);
        }
      } else if (project.mode === "presenter") {
        const pres = characters.find((c) => c.id === (cfg.presenter_id || "char-bima"));
        const layout = cfg.layout || "split_screen";
        const [presImg, slideImg] = await Promise.all([
          pres?.image_path ? loadImage(mediaUrl(pres.image_path)) : Promise.resolve(null),
          currentScene?.background_asset
            ? loadImage(mediaUrl(currentScene.background_asset))
            : Promise.resolve(null),
        ]);
        if (cancelled) return;

        if (layout === "fullscreen" && presImg) {
          const cw = canvasW * 0.42;
          const ch = canvasH * 0.86;
          ctx.drawImage(presImg, (canvasW - cw) / 2, canvasH * 0.12, cw, ch);
        } else if (layout === "corner_circle") {
          if (slideImg) ctx.drawImage(slideImg, 0, 0, canvasW, canvasH);
          if (presImg) {
            const d = Math.min(canvasW, canvasH) * 0.3;
            const x = canvasW - d - 24;
            const y = canvasH - d - 24;
            ctx.save();
            ctx.beginPath();
            ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(presImg, x, y, d, d);
            ctx.restore();
            ctx.strokeStyle = brandKit?.primary_color || "#6366F1";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          if (slideImg) {
            ctx.drawImage(slideImg, canvasW * 0.05, canvasH * 0.1, canvasW * 0.59, canvasH * 0.74);
          }
          if (presImg) {
            ctx.drawImage(presImg, canvasW * 0.66, canvasH * 0.16, canvasW * 0.32, canvasH * 0.78);
          }
        }
      } else if (project.mode === "film") {
        const mainChar = characters.find((c) => c.id === (cfg.main_character_id || "char-kira"));
        const charImg = mainChar?.image_path ? await loadImage(mediaUrl(mainChar.image_path)) : null;
        if (cancelled) return;
        if (charImg) {
          ctx.drawImage(charImg, canvasW * 0.36, canvasH * 0.28, canvasW * 0.28, canvasH * 0.64);
        }
      }

      // Brand Kit Logo / Watermark
      if (brandKit?.logo_path) {
        const logoImg = await loadImage(mediaUrl(brandKit.logo_path));
        if (!cancelled && logoImg) {
          const lw = canvasW * 0.12;
          const lh = (logoImg.height / Math.max(1, logoImg.width)) * lw;
          const margin = 18;
          let lx = canvasW - lw - margin;
          let ly = margin;
          if (brandKit.logo_position === "top-left") {
            lx = margin;
            ly = margin;
          } else if (brandKit.logo_position === "bottom-left") {
            lx = margin;
            ly = canvasH - lh - margin;
          } else if (brandKit.logo_position === "bottom-right") {
            lx = canvasW - lw - margin;
            ly = canvasH - lh - margin;
          }
          ctx.save();
          ctx.globalAlpha = brandKit.logo_opacity ?? 0.85;
          ctx.drawImage(logoImg, lx, ly, lw, lh);
          ctx.restore();
        }
      }

      // Subtitle preview
      if (cfg.subtitle_enabled !== false) {
        const subText =
          currentScene?.script_text ||
          "Teks percakapan otomatis muncul di sini dengan jelas dan rapi.";
        const spk = currentScene?.speaker_id || "SPEAKER_1";
        const color =
          project.mode === "clipper"
            ? cfg.highlight_color || "#FACC15"
            : spk === "SPEAKER_2"
            ? cfg.speaker2_color || "#F472B6"
            : cfg.speaker1_color || "#38BDF8";

        ctx.save();
        const family = brandKit?.font_family || "Arial";
        const maxW = canvasW * 0.88;
        const maxLines = 2;
        let fontSize = isVertical ? 30 : 26;
        let lines: string[] = [];
        // Kecilkan huruf sedikit demi sedikit sampai teks muat dalam maksimal 2 baris.
        for (; fontSize >= 16; fontSize -= 2) {
          ctx.font = `bold ${fontSize}px ${family}`;
          lines = wrapText(ctx, subText, maxW);
          if (lines.length <= maxLines) break;
        }
        if (lines.length > maxLines) {
          // Masih terlalu panjang: tampilkan awalnya saja (pratinjau; video akhir memotong per kalimat).
          lines = lines.slice(0, maxLines);
          let last = lines[maxLines - 1];
          while (last.length > 1 && ctx.measureText(last + "…").width > maxW) last = last.slice(0, -1);
          lines[maxLines - 1] = last.replace(/\s+$/, "") + "…";
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.lineJoin = "round";
        const lineH = fontSize * 1.25;
        const bottom = isVertical ? canvasH - 110 : canvasH - 30;
        const top = bottom - (lines.length - 1) * lineH;
        lines.forEach((ln, i) => {
          const y = top + i * lineH;
          ctx.lineWidth = Math.max(4, fontSize * 0.22);
          ctx.strokeStyle = "rgba(0,0,0,0.85)";
          ctx.strokeText(ln, canvasW / 2, y, maxW);
          ctx.fillStyle = color;
          ctx.fillText(ln, canvasW / 2, y, maxW);
        });
        ctx.restore();
      }
    }

    drawFrame();
    return () => {
      cancelled = true;
    };
  }, [project, scenes, characters, brandKit, previewCam, activeSceneIdx, canvasW, canvasH, currentScene, isVertical]);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl overflow-hidden border border-studio-border bg-black flex items-center justify-center shadow-2xl">
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          className={isVertical ? "max-h-[460px] w-auto" : "w-full h-auto"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-studio-card hover:bg-indigo-600/30 border border-studio-border text-xs font-medium text-white transition-colors"
        >
          {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isPlaying ? "Hentikan Simulasi" : "Putar Simulasi Kanvas"}
        </button>

        {project.mode === "podcast" && (
          <div className="flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-slate-400" />
            {(
              [
                ["wide", "Semua Pembicara"],
                ["host_a", "Kamera Host 1"],
                ["host_b", "Kamera Host 2"],
              ] as const
            ).map(([cam, label]) => (
              <button
                key={cam}
                type="button"
                onClick={() => setPreviewCam(cam)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  previewCam === cam
                    ? "bg-amber-500 text-slate-950"
                    : "bg-studio-card text-slate-300 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
