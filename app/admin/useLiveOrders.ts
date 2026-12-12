"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { Order } from "@/lib/format";

export type Live = { total: number; pending: number; today: number; today_revenue: number; last_id: number; latest: Order[]; baseline: number; fresh: number };

const n = (v: unknown) => Number(v) || 0;

/** লাইভ অর্ডার কাউন্টার: প্রতি ৬ সেকেন্ডে হালকা রিকোয়েস্ট; নতুন অর্ডার এলে onNew চলে (সাউন্ড + মেসেজ) */
export function useLiveOrders(enabled: boolean, onNew: (fresh: Order[], total: number) => void) {
  const [live, setLive] = useState<Live | null>(null);
  const last = useRef<number | null>(null);
  const prevTotal = useRef(0);
  const base = useRef(0);
  const fresh = useRef(0);
  const cb = useRef(onNew);
  useEffect(() => { cb.current = onNew; });

  const load = useCallback(async () => {
    try {
      const r = await api("/admin/orders/live", { silent: true });
      const l = { total: n(r.total), pending: n(r.pending), today: n(r.today), today_revenue: n(r.today_revenue), last_id: n(r.last_id), latest: (r.latest ?? []) as Order[] };
      if (last.current === null) { base.current = l.last_id; }
      else if (l.last_id > last.current) {
        const got = l.latest.filter((o) => o.id > (last.current as number));
        const count = Math.max(1, got.length, l.total - prevTotal.current);
        fresh.current += count;
        cb.current(got, count);
      }
      last.current = l.last_id; prevTotal.current = l.total;
      setLive({ ...l, baseline: base.current, fresh: fresh.current });
    } catch { /* নেটওয়ার্ক সমস্যায় পুরনো সংখ্যা থাকে */ }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 6000);
    const v = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, [enabled, load]);

  return live;
}
