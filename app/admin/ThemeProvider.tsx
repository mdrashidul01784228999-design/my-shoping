"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DARK_KEY, migrate, modeOf, THEME_KEY, type Mode, type ThemeId } from "./themes";

type T = { theme: ThemeId; mode: Mode; setTheme: (t: ThemeId) => void; toggle: () => void };
const Ctx = createContext<T>({ theme: "midnight", mode: "dark", setTheme: () => {}, toggle: () => {} });
export const useTheme = () => useContext(Ctx);

const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

/** অ্যাডমিনের থিম (৭টি) — পছন্দ ব্রাউজারে মনে রাখে; শুধু অ্যাডমিন প্যানেলে প্রযোজ্য */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, set] = useState<ThemeId>("midnight");

  useEffect(() => {
    try { const t = migrate(localStorage.getItem(THEME_KEY)); if (t) set(t); } catch { /* ignore */ }
  }, []);

  const setTheme = useCallback((t: ThemeId) => {
    set(t); save(THEME_KEY, t);
    if (modeOf(t) === "dark") save(DARK_KEY, t);
  }, []);

  // সান/মুন সুইচ: লাইট থাকলে শেষ ডার্ক থিমে, ডার্ক থাকলে ডে-লাইটে
  const toggle = useCallback(() => {
    if (modeOf(theme) === "light") { let d = migrate(null); try { d = migrate(localStorage.getItem(DARK_KEY)); } catch { /* ignore */ } setTheme(d ?? "midnight"); }
    else { save(DARK_KEY, theme); setTheme("daylight"); }
  }, [theme, setTheme]);

  const value = useMemo(() => ({ theme, mode: modeOf(theme), setTheme, toggle }), [theme, setTheme, toggle]);
  return (
    <Ctx.Provider value={value}>
      <div className="adm" data-theme={theme} data-mode={value.mode} suppressHydrationWarning>{children}</div>
    </Ctx.Provider>
  );
}
