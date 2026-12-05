"use client";

import { useEffect } from "react";
import { useUi } from "./UiSettings";

/** গ্লোবাল ৩D টিল্ট (মাউসে .card-hover/.t3d এ) + ট্যাপে হালকা ভাইব্রেশন */
export default function AppEffects() {
  const { ui } = useUi();

  useEffect(() => {
    if (!ui.haptics || !("vibrate" in navigator)) return;
    const tap = (e: Event) => { if ((e.target as HTMLElement).closest?.("button, .btn, [data-haptic]")) navigator.vibrate(8); };
    document.addEventListener("click", tap, { passive: true });
    return () => document.removeEventListener("click", tap);
  }, [ui.haptics]);

  useEffect(() => {
    if (!ui.fx3d || window.matchMedia("(hover: none)").matches) return;
    let cur: HTMLElement | null = null, raf = 0;
    const reset = () => { if (cur) { cur.style.transform = ""; cur = null; } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = (e.target as HTMLElement).closest?.(".card-hover, .t3d") as HTMLElement | null;
      if (cur && cur !== el) reset();
      if (!el || el.closest(".tilt")) return;
      cur = el;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 9).toFixed(2)}deg) rotateY(${((x - 0.5) * 11).toFixed(2)}deg) translateY(-4px)`;
        el.style.setProperty("--gx", `${x * 100}%`); el.style.setProperty("--gy", `${y * 100}%`);
      });
    };
    const out = (e: PointerEvent) => { if (cur && !cur.contains(e.relatedTarget as Node)) reset(); };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", out, { passive: true });
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", out); cancelAnimationFrame(raf); reset(); };
  }, [ui.fx3d]);

  return null;
}
