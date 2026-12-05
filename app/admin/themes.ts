/** অ্যাডমিন প্যানেলের ৭টি প্রিমিয়াম থিম — রঙগুলো globals.css-এ (.adm[data-theme="..."]) */
export type ThemeId = "midnight" | "daylight" | "violet" | "emerald" | "rose" | "ocean" | "gold";
export type Mode = "dark" | "light";

export const THEMES: { id: ThemeId; name: string; sub: string; mode: Mode; sw: [string, string, string] }[] = [
  { id: "midnight", name: "মিডনাইট ব্লু", sub: "ডার্ক · ডিফল্ট", mode: "dark", sw: ["#0c0e15", "#151823", "#1d9bf0"] },
  { id: "daylight", name: "ডে-লাইট", sub: "লাইট · ক্লিন", mode: "light", sw: ["#f1f3f9", "#ffffff", "#1d8fe6"] },
  { id: "violet", name: "রয়্যাল ভায়োলেট", sub: "ডার্ক · বেগুনি", mode: "dark", sw: ["#0d0a18", "#181330", "#8b5cf6"] },
  { id: "emerald", name: "এমারেল্ড নাইট", sub: "ডার্ক · সবুজ", mode: "dark", sw: ["#06100c", "#0f1e18", "#10b981"] },
  { id: "rose", name: "রোজ গোল্ড", sub: "ডার্ক · রোজ", mode: "dark", sw: ["#130c0e", "#22151a", "#f4977f"] },
  { id: "ocean", name: "ডিপ ওশান", sub: "ডার্ক · সায়ান", mode: "dark", sw: ["#050f16", "#0d2230", "#06b6d4"] },
  { id: "gold", name: "গোল্ড লাক্স", sub: "ব্ল্যাক · গোল্ড", mode: "dark", sw: ["#090806", "#17140d", "#e0b04a"] },
];

export const THEME_KEY = "adm-theme";
export const DARK_KEY = "adm-dark-pref"; // লাইট↔ডার্ক সুইচে শেষ ব্যবহৃত ডার্ক থিম
export const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);
export const modeOf = (id: ThemeId): Mode => THEMES.find((t) => t.id === id)?.mode ?? "dark";
/** আগের "dark"/"light" সেভ করা মানও চলবে */
export const migrate = (v: unknown): ThemeId | null => (v === "dark" ? "midnight" : v === "light" ? "daylight" : isTheme(v) ? v : null);
