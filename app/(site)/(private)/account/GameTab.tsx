"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bnum, gtk, loadGame, transferGame, type GameSummary } from "@/lib/game";
import { toast } from "@/lib/toast";

/** আমার গেম ওয়ালেট — সাধারণ ওয়ালেট থেকে আলাদা */
export default function GameTab({ onDone }: { onDone?: () => void }) {
  const [g, setG] = useState<GameSummary | null>(null);
  const [amt, setAmt] = useState("");
  const load = useCallback(async () => { try { setG(await loadGame()); } catch { /* ignore */ } }, []);
  useEffect(() => { load(); }, [load]);
  // রিয়েলটাইম: প্রতি ১৫ সেকেন্ডে ও ট্যাবে ফিরলে নতুন করে আনে; রাত ১২টা পর্যন্ত কাউন্টডাউন চলে
  const [left, setLeft] = useState("");
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") load(); };
    const t = setInterval(f, 15_000);
    document.addEventListener("visibilitychange", f);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); };
  }, [load]);
  useEffect(() => {
    if (!g?.settle_at) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((new Date(g.settle_at).getTime() - Date.now()) / 1000));
      if (s === 0) { load(); }
      const p = (n: number) => String(n).padStart(2, "0");
      setLeft(`${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`);
    };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [g?.settle_at, load]);

  const go = async () => {
    const a = Number(amt);
    if (!(a > 0)) return toast.error("পরিমাণ লিখুন");
    try { setG(await transferGame(a)); setAmt(""); toast.success("সাধারণ ওয়ালেটে ট্রান্সফার হয়েছে ✅"); onDone?.(); } catch { /* error toast client.ts দেখায় */ }
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card p-5">
        <p className="muted text-xs">গেমের টাকা (আলাদা ওয়ালেট)</p>
        <p className="gold-text text-3xl font-extrabold">{gtk(g?.balance ?? 0)}</p>
        <div className="mt-3 space-y-1 text-sm">
          <p>আজকের পয়েন্ট: <b>{bnum(g?.today.points ?? 0)}</b> / {bnum(g?.today.max_points ?? 0)}</p>
          <p>আজকের রেট: <b>{gtk(g?.today.rate ?? 0.2)}</b> প্রতি পয়েন্ট {g && g.today.rate !== g.base_rate ? (g.today.rate > g.base_rate ? "📈 বেশি" : "📉 কম") : ""}</p>
          <p>আনুমানিক আজকের টাকা: <b>{gtk(g?.today.estimate ?? 0)}</b></p>
        </div>
        {left && <p className="mt-2 text-sm">⏳ আজকের পয়েন্ট টাকা হতে বাকি: <b className="tabular-nums">{left}</b></p>}
        <p className="muted mt-2 text-xs">রাত ১২টার পর আজকের পয়েন্ট টাকা হয়ে গেম ওয়ালেটে জমা হয়। রেট মাঝে মাঝে কম-বেশি হয়।</p>
        <Link href="/games" className="btn btn-gold mt-4">🎮 গেম খেলুন</Link>
      </div>

      <div className="card p-5">
        <h2 className="font-bold">সাধারণ ওয়ালেটে নিন</h2>
        <p className="muted mt-1 text-xs">সাধারণ ওয়ালেটে নিলে bKash/Nagad/Rocket-এ তুলতে পারবেন। সর্বনিম্ন {gtk(g?.min_transfer ?? 50)}।</p>
        <div className="mt-3 flex gap-2">
          <input className="input min-w-0 flex-1" inputMode="decimal" placeholder="টাকা" value={amt} onChange={(e) => setAmt(e.target.value)} />
          <button className="btn btn-gold" onClick={go}>ট্রান্সফার</button>
        </div>
      </div>

      <div className="card p-5 md:col-span-2">
        <h2 className="font-bold">আগের দিনের হিসাব</h2>
        {g?.history.length ? (
          <div className="table-wrap mt-3">
            <table className="tbl"><thead><tr><th>তারিখ</th><th>পয়েন্ট</th><th>রেট</th><th>টাকা</th></tr></thead><tbody>
              {g.history.map((h) => <tr key={h.day}><td>{h.day}</td><td>{bnum(h.points)}</td><td>{gtk(h.rate)}</td><td className="font-bold text-[var(--green)]">+{gtk(h.amount)}</td></tr>)}
            </tbody></table>
          </div>
        ) : <p className="muted mt-2 text-sm">এখনও কোনো হিসাব নেই। গেম খেলুন, পয়েন্ট জমান!</p>}
      </div>
    </div>
  );
}
