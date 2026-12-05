"use client";

import { useEffect, useState } from "react";

const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");
const bn = (n: number) => n.toLocaleString("bn-BD");

/** ফুটারে: এখন অনলাইনে কতজন + মোট পেজ ভিউ (প্রতি ১০ সেকেন্ডে আপডেট) */
export default function LiveCount() {
  const [d, setD] = useState<{ online: number; total_views: number } | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => fetch(`${BASE}/api/live`, { cache: "no-store" }).then((r) => r.json()).then((j) => on && setD(j)).catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => { on = false; clearInterval(t); };
  }, []);
  if (!d) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-4 text-xs muted" aria-live="polite">
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />এখন অনলাইনে: <b className="text-[var(--green)]">{bn(d.online)}</b> জন</span>
      <span>মোট পেজ ভিউ: <b className="text-white">{bn(d.total_views)}</b></span>
    </p>
  );
}
