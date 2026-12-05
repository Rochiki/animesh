"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";

interface HelpTipProps {
  text: string;
}

export function HelpTip({ text }: HelpTipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center ml-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label="Penjelasan fitur"
        className="text-slate-400 hover:text-indigo-300 transition-colors focus:outline-none"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 rounded-xl bg-slate-900 border border-indigo-500/40 px-3 py-2 text-xs leading-relaxed text-slate-200 shadow-xl pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}
