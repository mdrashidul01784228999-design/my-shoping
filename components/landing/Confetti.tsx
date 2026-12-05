"use client";

import { useEffect } from "react";

/** পেজ খুললে একবার রঙিন কনফেত্তি ছোটে (থিমের রঙে). কম-মোশন সেটিং থাকলে চলে না */
export default function Confetti({ colors }: { colors: string[] }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let off = false;
    const t = setTimeout(async () => {
      try {
        const { default: confetti } = await import("canvas-confetti");
        if (off) return;
        const o = { colors, disableForReducedMotion: true, zIndex: 40 };
        confetti({ ...o, particleCount: 70, spread: 75, origin: { x: 0.15, y: 0.7 }, angle: 60 });
        confetti({ ...o, particleCount: 70, spread: 75, origin: { x: 0.85, y: 0.7 }, angle: 120 });
      } catch { /* কনফেত্তি না চললেও পেজ ঠিক থাকবে */ }
    }, 600);
    return () => { off = true; clearTimeout(t); };
  }, [colors]);
  return null;
}
