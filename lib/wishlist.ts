"use client";

import { useCallback, useEffect, useState } from "react";

/** পছন্দের তালিকা (ওয়িশলিস্ট) — ব্রাউজারে সেভ হয়, লগইন লাগে না */
const KEY = "ms-wish";
const read = (): string[] => {
  try { const j = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(j) ? j.filter((x) => typeof x === "string") : []; } catch { return []; }
};

export function useWishlist() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setIds(read());
    sync();
    window.addEventListener("ms-wish", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("ms-wish", sync); window.removeEventListener("storage", sync); };
  }, []);
  const toggle = useCallback((id: string) => {
    const cur = read();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur].slice(0, 100);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
    window.dispatchEvent(new Event("ms-wish"));
  }, []);
  return { ids, count: ids.length, has: (id: string) => ids.includes(id), toggle };
}
