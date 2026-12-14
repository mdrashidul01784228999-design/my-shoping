"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/** সাইটের ইউজার-সেটিং: থিম, ৩D ইফেক্ট, মোশন, ভাইব্রেশন — ব্রাউজারে মনে রাখে (ms-ui) */
export type ThemeId = "gold" | "violet" | "emerald" | "rose" | "ocean" | "amoled";

export const UI_THEMES: { id: ThemeId; name: string; sub: string; sw: [string, string, string]; bar: string }[] = [
  { id: "gold", name: "প্রিমিয়াম গোল্ড", sub: "ডিফল্ট · গোল্ড + ভায়োলেট", sw: ["#07070d", "#7c3aed", "#f5c04a"], bar: "#07070d" },
  { id: "violet", name: "রয়্যাল ভায়োলেট", sub: "বেগুনি · রাজকীয়", sw: ["#0b0816", "#7c3aed", "#c4b5fd"], bar: "#0b0816" },
  { id: "emerald", name: "এমারেল্ড নাইট", sub: "গাঢ় সবুজ · সতেজ", sw: ["#04100b", "#059669", "#34d399"], bar: "#04100b" },
  { id: "rose", name: "রোজ গোল্ড", sub: "গোলাপি-সোনালি", sw: ["#130a0d", "#be185d", "#f4977f"], bar: "#130a0d" },
  { id: "ocean", name: "ডিপ ওশান", sub: "সায়ান · শান্ত", sw: ["#030f18", "#0e7490", "#22d3ee"], bar: "#030f18" },
  { id: "amoled", name: "AMOLED ব্ল্যাক", sub: "পিউর ব্ল্যাক · ব্যাটারি সাশ্রয়ী", sw: ["#000000", "#4f46e5", "#f5c04a"], bar: "#000000" },
];

/** ফন্ট বেছে নেওয়ার অপশন — data-font অ্যাট্রিবিউট দিয়ে পুরো সাইটে বদলায় (CSS: app/globals.css) */
export type FontId = "noto" | "hind" | "serif" | "baloo" | "poppins" | "system";
export const UI_FONTS: { id: FontId; name: string; sub: string; stack: string }[] = [
  { id: "noto", name: "নোটো সানস", sub: "ডিফল্ট · পরিষ্কার", stack: "'Noto Sans Bengali', 'Hind Siliguri', 'Kalpurush', 'Nirmala UI', system-ui, sans-serif" },
  { id: "hind", name: "হিন্দ শিলিগুড়ি", sub: "হালকা · আধুনিক", stack: "'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', system-ui, sans-serif" },
  { id: "serif", name: "নোটো সেরিফ", sub: "বইয়ের মতো · ক্লাসিক", stack: "'Noto Serif Bengali', 'Kalpurush', 'Nirmala UI', serif" },
  { id: "baloo", name: "বালু দা", sub: "গোল · বন্ধুত্বপূর্ণ", stack: "'Baloo Da 2', 'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', system-ui, sans-serif" },
  { id: "poppins", name: "পপিনস", sub: "ইংরেজি স্টাইলিশ · বাংলা ফলব্যাক", stack: "'Poppins', 'Noto Sans Bengali', 'Hind Siliguri', 'Nirmala UI', system-ui, sans-serif" },
  { id: "system", name: "সিস্টেম ফন্ট", sub: "ফোনের নিজস্ব · সবচেয়ে দ্রুত", stack: "system-ui, -apple-system, 'Segoe UI', 'Nirmala UI', sans-serif" },
];

export type TextSize = "sm" | "md" | "lg";
export type Grid = "1" | "2";                 // মোবাইলে পণ্যের কলাম
export type Density = "cozy" | "compact";     // ফাঁকা জায়গা কম/বেশি
export type Corners = "round" | "sharp";      // কোণ গোল/সোজা
export type UiState = { theme: ThemeId; fx3d: boolean; motion: boolean; haptics: boolean; autoload: boolean; text: TextSize; grid: Grid; density: Density; corners: Corners; nav: boolean; font: FontId };
export const UI_DEFAULT: UiState = { theme: "gold", fx3d: true, motion: true, haptics: true, autoload: true, text: "md", grid: "2", density: "cozy", corners: "round", nav: true, font: "noto" };
export const UI_KEY = "ms-ui";

type Ctx = { ui: UiState; set: (p: Partial<UiState>) => void; reset: () => void };
const C = createContext<Ctx>({ ui: UI_DEFAULT, set: () => {}, reset: () => {} });
export const useUi = () => useContext(C);

const apply = (s: UiState) => {
  const d = document.documentElement;
  d.dataset.theme = s.theme; d.dataset.fx = s.fx3d ? "on" : "off"; d.dataset.motion = s.motion ? "on" : "off"; d.dataset.text = s.text; d.dataset.grid = s.grid; d.dataset.density = s.density; d.dataset.corners = s.corners; d.dataset.nav = s.nav ? "on" : "off"; d.dataset.font = s.font || "noto";
  const bar = UI_THEMES.find((t) => t.id === s.theme)?.bar ?? "#07070d";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bar));
};

export default function UiProvider({ children }: { children: React.ReactNode }) {
  const [ui, setUi] = useState<UiState>(UI_DEFAULT);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(UI_KEY) || "{}");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const s = { ...UI_DEFAULT, ...(reduce && raw.motion === undefined ? { motion: false, fx3d: false } : {}), ...raw } as UiState;
      setUi(s); apply(s);
    } catch { /* ignore */ }
  }, []);

  const set = useCallback((p: Partial<UiState>) => {
    setUi((o) => { const n = { ...o, ...p }; apply(n); try { localStorage.setItem(UI_KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  }, []);
  const reset = useCallback(() => { setUi(UI_DEFAULT); apply(UI_DEFAULT); try { localStorage.removeItem(UI_KEY); } catch { /* ignore */ } }, []);

  const value = useMemo(() => ({ ui, set, reset }), [ui, set, reset]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
