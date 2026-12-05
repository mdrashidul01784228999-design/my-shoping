"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { buzz, play } from "@/lib/mnSound";

/** না-পড়া মেসেজের সংখ্যা (হেডারের ব্যাজ) — রিয়েলটাইম: ১০ সেকেন্ডে ও ট্যাবে ফিরলে */
export function useUnread(enabled: boolean, quiet = false) {
  const [n, setN] = useState(0);
  const prev = useRef<number | null>(null);
  const quietRef = useRef(quiet);
  quietRef.current = quiet;
  useEffect(() => {
    if (!enabled) { setN(0); prev.current = null; return; }
    const load = () => { if (document.visibilityState === "visible") api<{ unread: number }>("/my/chat/unread", { silent: true }).then((r) => { if (prev.current !== null && r.unread > prev.current && !quietRef.current) { play("notify"); buzz(25); } prev.current = r.unread; setN(r.unread); }).catch(() => {}); };
    load();
    const t = setInterval(load, 10000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("mn:unread", load);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", load); window.removeEventListener("mn:unread", load); };
  }, [enabled]);
  return n;
}
