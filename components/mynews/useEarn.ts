"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { NewsEarn } from "@/lib/mynews";

/** আমার মাইনিউজ আয় + আজকের পোস্টের সীমা — রিয়েলটাইম (১৫ সেকেন্ডে ও ট্যাবে ফিরলেই রিফ্রেশ) */
export function useEarn(enabled: boolean) {
  const [d, setD] = useState<NewsEarn | null>(null);
  const load = useCallback(() => {
    if (!enabled || document.visibilityState !== "visible") return;
    api<NewsEarn>("/my/news", { silent: true }).then(setD).catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) { setD(null); return; }
    load();
    const t = setInterval(load, 15000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("mn:earn", load);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", load); window.removeEventListener("mn:earn", load); };
  }, [enabled, load]);

  return { earn: d, reload: load };
}
