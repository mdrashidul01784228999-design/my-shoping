import type { CSSProperties } from "react";

/** ল্যান্ডিং পেজের ১০টি থিম। আইডিগুলো ব্যাকএন্ডের LandingController::THEMES এর সাথে মিল রাখতে হবে। */
export type ShapeId = "gem" | "knot" | "blob" | "cube" | "ring" | "star";
export type LandingTheme = {
  id: string; name: string; emoji: string; dark: boolean;
  base: string;      // পেজের মূল ব্যাকগ্রাউন্ড
  surface: string;   // কার্ডের ব্যাকগ্রাউন্ড
  line: string; text: string; muted: string; input: string;
  a: string; b: string; c: string;   // তিনটি উজ্জ্বল রং (বাটন, শিরোনাম, ৩ডি, অফার)
  on: string;        // বাটনের লেখার রং
  shape: ShapeId;    // থিমের ডিফল্ট ৩ডি আকৃতি
};

const dk = (id: string, name: string, emoji: string, base: string, a: string, b: string, c: string, shape: ShapeId, extra: Partial<LandingTheme> = {}): LandingTheme => ({
  id, name, emoji, dark: true, base, surface: "rgba(255,255,255,.055)", line: "rgba(255,255,255,.12)", text: "#f1f1fa", muted: "#a6a6c0", input: "rgba(255,255,255,.07)", a, b, c, on: "#ffffff", shape, ...extra,
});
const lt = (id: string, name: string, emoji: string, base: string, text: string, muted: string, a: string, b: string, c: string, shape: ShapeId): LandingTheme => ({
  id, name, emoji, dark: false, base, surface: "rgba(255,255,255,.82)", line: "rgba(20,20,60,.12)", text, muted, input: "#ffffff", a, b, c, on: "#ffffff", shape,
});

export const THEMES: LandingTheme[] = [
  dk("neon", "নিয়ন নাইট", "🌌", "#07070d", "#8b5cf6", "#1d9bf0", "#ec4899", "gem"),
  dk("sunset", "সানসেট", "🌅", "#1a0b12", "#ff7a18", "#ff3d6e", "#ffd23f", "blob"),
  dk("ocean", "ওশান", "🌊", "#041420", "#06b6d4", "#3b82f6", "#5eead4", "knot"),
  dk("forest", "ফরেস্ট", "🌿", "#07140d", "#22c55e", "#84cc16", "#2dd4bf", "ring"),
  lt("candy", "ক্যান্ডি পপ", "🍭", "#fff1f8", "#3b0a2a", "#8a4a70", "#ec4899", "#a855f7", "#f59e0b", "cube"),
  dk("gold", "গোল্ড লাক্সারি", "👑", "#0d0a04", "#f5c04a", "#d97706", "#fde68a", "star", { on: "#2a1d00" }),
  lt("mint", "মিন্ট ফ্রেশ", "🍃", "#effcf8", "#053b36", "#4b7f79", "#0d9488", "#0284c7", "#65a30d", "ring"),
  dk("royal", "রয়্যাল পার্পল", "🔮", "#120820", "#a855f7", "#6366f1", "#f0abfc", "knot"),
  dk("fire", "ফায়ার রেড", "🔥", "#140505", "#ef4444", "#f97316", "#facc15", "star"),
  lt("cloud", "ক্লাউড ক্লিন", "☁️", "#f4f7fc", "#111827", "#5b6478", "#2563eb", "#7c3aed", "#06b6d4", "gem"),
  // ---- নতুন ১০টি ----
  dk("aurora", "অরোরা", "🌠", "#06101a", "#34d399", "#818cf8", "#f472b6", "blob"),
  lt("rose", "রোজ গার্ডেন", "🌹", "#fff1f3", "#4c0519", "#9a4a5c", "#e11d48", "#f97316", "#db2777", "star"),
  lt("lemon", "লেমন ফ্রেশ", "🍋", "#fffbe6", "#3a3000", "#8a7a2a", "#eab308", "#f97316", "#84cc16", "cube"),
  dk("midnight", "মিডনাইট ব্লু", "🌃", "#050816", "#3b82f6", "#6366f1", "#22d3ee", "gem"),
  dk("coffee", "কফি ব্রাউন", "☕", "#160e08", "#d6a066", "#b45309", "#fcd9a8", "ring", { on: "#2a1608" }),
  lt("lavender", "ল্যাভেন্ডার", "💜", "#f6f1ff", "#2e1065", "#7a63a8", "#8b5cf6", "#ec4899", "#38bdf8", "knot"),
  lt("sky", "স্কাই ব্লু", "🪁", "#eef8ff", "#082f49", "#4a7a96", "#0ea5e9", "#6366f1", "#14b8a6", "ring"),
  dk("lava", "লাভা", "🌋", "#120403", "#f43f5e", "#fb923c", "#fde047", "blob"),
  dk("emerald", "এমারেল্ড", "🍀", "#04140f", "#10b981", "#06b6d4", "#a3e635", "gem"),
  dk("mono", "মনো ব্ল্যাক", "🖤", "#0a0a0a", "#e5e5e5", "#a3a3a3", "#ffffff", "cube", { on: "#111111" }),
];

export const THEME_IDS = THEMES.map((t) => t.id);
export const SHAPES: { id: ShapeId | "off"; name: string; emoji: string }[] = [
  { id: "gem", name: "জেম", emoji: "💎" }, { id: "knot", name: "টুইস্ট", emoji: "🌀" }, { id: "blob", name: "ব্লব", emoji: "🫧" },
  { id: "cube", name: "গিফট বক্স", emoji: "🎁" }, { id: "ring", name: "রিং", emoji: "💍" }, { id: "star", name: "স্টার", emoji: "⭐" },
  { id: "off", name: "৩ডি বন্ধ", emoji: "🚫" },
];

/** ডিজাইন অপশন (সব শুধু সাজসজ্জা). আইডিগুলো ব্যাকএন্ডের LandingController::DESIGN এর সাথে মিল রাখতে হবে */
export type Design = { layout: string; bg: string; card: string; btn: string; font: string; confetti: boolean };
export const DESIGN_OPTIONS: { key: keyof Omit<Design, "confetti">; label: string; items: { id: string; name: string; emoji: string }[] }[] = [
  { key: "layout", label: "📐 লেআউট", items: [{ id: "split", name: "ছবি বামে", emoji: "◧" }, { id: "reverse", name: "ছবি ডানে", emoji: "◨" }, { id: "center", name: "মাঝখানে", emoji: "▣" }] },
  { key: "bg", label: "🖼️ ব্যাকগ্রাউন্ড", items: [{ id: "glow", name: "রঙিন আভা", emoji: "🌈" }, { id: "dots", name: "ডটস", emoji: "⚬" }, { id: "grid", name: "গ্রিড", emoji: "▦" }, { id: "stripes", name: "স্ট্রাইপ", emoji: "▨" }, { id: "plain", name: "সাদামাটা", emoji: "▢" }] },
  { key: "card", label: "🃏 কার্ড স্টাইল", items: [{ id: "glass", name: "গ্লাস", emoji: "🪟" }, { id: "solid", name: "সলিড", emoji: "⬛" }, { id: "outline", name: "আউটলাইন", emoji: "🔲" }, { id: "neon", name: "নিয়ন গ্লো", emoji: "✨" }] },
  { key: "btn", label: "🔘 বাটন স্টাইল", items: [{ id: "round", name: "রাউন্ড", emoji: "▭" }, { id: "pill", name: "পিল", emoji: "💊" }, { id: "sharp", name: "শার্প", emoji: "◼" }, { id: "glow", name: "গ্লো", emoji: "💡" }] },
  { key: "font", label: "🔤 ফন্ট স্টাইল", items: [{ id: "sans", name: "সাধারণ", emoji: "অ" }, { id: "serif", name: "সেরিফ", emoji: "ক" }, { id: "rounded", name: "রাউন্ডেড", emoji: "খ" }, { id: "mono", name: "মনো", emoji: "গ" }] },
];
export const DESIGN_DEFAULT: Design = { layout: "split", bg: "glow", card: "glass", btn: "round", font: "sans", confetti: false };
export function resolveDesign(d?: Record<string, unknown> | null): Design {
  const o = { ...DESIGN_DEFAULT };
  for (const g of DESIGN_OPTIONS) { const v = d?.[g.key]; if (typeof v === "string" && g.items.some((i) => i.id === v)) o[g.key] = v; }
  o.confetti = d?.confetti === true; return o;
}
/** ডিফল্টের বাইরের অপশনগুলোই শুধু পাঠাই (সব ডিফল্ট হলে null) */
export function cleanDesign(d: Design): Record<string, string | boolean> | null {
  const o: Record<string, string | boolean> = {};
  for (const g of DESIGN_OPTIONS) if (d[g.key] !== DESIGN_DEFAULT[g.key]) o[g.key] = d[g.key];
  if (d.confetti) o.confetti = true; return Object.keys(o).length ? o : null;
}

/** সেভ করা থিম আইডি থেকে থিম; না থাকলে "ক্লাসিক" (পুরনো পেজ — শুধু নিজের বেছে নেওয়া একটি রং) */
export function resolveTheme(id: string | null | undefined, color?: string | null): LandingTheme {
  const t = THEMES.find((x) => x.id === id);
  if (t) return t;
  const c = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#8b5cf6";
  return { ...THEMES[0], id: "classic", name: "ক্লাসিক", emoji: "🎨", a: c, b: c };
}

export function resolveShape(shape: string | null | undefined, t: LandingTheme): ShapeId | "off" {
  if (shape === "off") return "off";
  return (SHAPES.find((s) => s.id === shape)?.id as ShapeId | undefined) ?? t.shape;
}

/** পেজের মূল div-এ বসানো CSS ভেরিয়েবল — globals.css এর .lp-root এগুলো ব্যবহার করে */
export function themeStyle(t: LandingTheme): CSSProperties {
  const bg = `radial-gradient(900px 520px at 12% -8%, ${t.a}${t.dark ? "38" : "30"}, transparent 62%), radial-gradient(820px 520px at 100% 4%, ${t.b}${t.dark ? "2e" : "26"}, transparent 60%), radial-gradient(700px 500px at 50% 105%, ${t.c}${t.dark ? "22" : "22"}, transparent 60%), ${t.base}`;
  return {
    "--lp-bg": bg, "--lp-bg-solid": t.base, "--lp-surface": t.surface, "--lp-line": t.line, "--lp-text": t.text, "--lp-muted": t.muted, "--lp-input": t.input,
    "--lp-a": t.a, "--lp-b": t.b, "--lp-c": t.c, "--lp-on": t.on, colorScheme: t.dark ? "dark" : "light",
  } as CSSProperties;
}
