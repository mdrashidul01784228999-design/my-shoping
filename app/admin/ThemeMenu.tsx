"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./icons";
import { playSwap } from "./sound";
import { useTheme } from "./ThemeProvider";
import { THEMES } from "./themes";

/** 🎨 থিম পিকার — ৭টি প্রিমিয়াম থিম */
export default function ThemeMenu() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" className="adm-ibtn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="থিম বাছুন" title="থিম বাছুন"><Icon n="palette" /></button>
      {open && (
        <div className="adm-pop" role="menu" aria-label="থিম">
          <p className="muted px-2 pb-1.5 pt-1 text-[11px]">থিম বাছুন · ৭টি</p>
          {THEMES.map((t) => (
            <button key={t.id} type="button" role="menuitemradio" aria-checked={theme === t.id} className="adm-theme-row" onClick={() => { setTheme(t.id); playSwap(); }}>
              <span className="adm-sw" aria-hidden="true">{t.sw.map((c, i) => <i key={i} style={{ background: c }} />)}</span>
              <span className="min-w-0 flex-1 text-left"><b className="block truncate text-[13px]">{t.name}</b><span className="muted block text-[11px]">{t.sub}</span></span>
              {theme === t.id && <span className="h-4 w-4 text-[var(--accent)]"><Icon n="check" /></span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
