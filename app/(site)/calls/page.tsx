"use client";

import { useEffect, useState } from "react";
import { getCallHistory, type CallRow } from "@/lib/extra";
import { getToken } from "@/lib/client";

const dur = (s: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—");

/** কলের ইতিহাস — GET /api/my/call/history */
export default function CallsPage() {
  const [list, setList] = useState<CallRow[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!getToken()) { setList([]); setErr("কলের ইতিহাস দেখতে লগইন করুন"); return; }
    getCallHistory().then((r) => setList(r.calls)).catch((e) => { setList([]); setErr((e as Error).message); });
  }, []);

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-4 text-2xl font-extrabold">📞 কলের ইতিহাস</h1>
      {err && <p role="alert" className="mb-3 text-sm text-[var(--red)]">{err}</p>}
      {list === null && <p className="muted">লোড হচ্ছে…</p>}
      {list && !list.length && !err && <p className="muted">এখনও কোনো কল নেই।</p>}
      <ul className="space-y-2">
        {list?.map((c) => (
          <li key={c.id} className="card flex items-center gap-3 p-3">
            <span className="text-xl" aria-hidden>{c.kind === "video" ? "🎥" : "📞"}</span>
            <div className="min-w-0 flex-1">
              <b className="block truncate">{c.peer.name}</b>
              <small className="muted">{c.direction === "out" ? "↗ আউটগোয়িং" : "↙ ইনকামিং"} · {new Date(c.at * 1000).toLocaleString("bn-BD")}</small>
            </div>
            <span className={c.missed ? "text-[var(--red)]" : "muted"}>{c.missed ? "মিসড" : dur(c.duration)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
