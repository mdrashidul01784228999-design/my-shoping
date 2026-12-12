"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getToken } from "@/lib/client";

const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");

const getSid = () => {
  try {
    let s = localStorage.getItem("ms-sid");
    if (!s) { s = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)); localStorage.setItem("ms-sid", s); }
    return s;
  } catch { return "anon-" + Math.random().toString(36).slice(2, 12); }
};

const send = (type: "view" | "ping", path: string) => {
  if (path.startsWith("/admin")) return;
  const body = JSON.stringify({ sid: getSid(), path, type, referrer: type === "view" ? document.referrer : undefined });
  try {
    fetch(`${BASE}/api/track`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }, body, keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
};

/** প্রতি পেজ ভিউ গণনা + প্রতি ২০ সেকেন্ডে "আমি অনলাইন" সিগন্যাল (ট্যাব দেখা যাচ্ছে এমন সময়ে) */
export default function Tracker() {
  const path = usePathname();
  useEffect(() => { send("view", path); }, [path]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") send("ping", window.location.pathname); }, 20000);
    return () => clearInterval(t);
  }, []);
  return null;
}
