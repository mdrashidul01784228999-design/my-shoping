"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/Providers";
import { bnum, gtk, loadGame, sendPoints, transferGame, type GameSummary } from "@/lib/game";

/**
 * সব গেমের পেজে ভাসমান গেম-ওয়ালেট: খেলার সময় পয়েন্ট জমা হয়, গেমের টাকা সাধারণ ওয়ালেট থেকে আলাদা দেখায়।
 * গেমের কোড বদলাতে হয় না — গেম-পেজে সক্রিয়ভাবে (ট্যাব খোলা + স্ক্রিন টাচ/ক্লিক/কী) থাকলেই পয়েন্ট।
 * কোনো গেম নিজে বোনাস পয়েন্ট দিতে চাইলে:  window.dispatchEvent(new CustomEvent("game-points", { detail: 3 }))
 */
const TICK_MS = 30_000; // প্রতি ৩০ সেকেন্ড সক্রিয় খেলায় ১ পয়েন্ট (সার্ভারও একই সীমা মানে)
const IDLE_MS = 20_000; // ২০ সেকেন্ড কিছু না ছুঁলে নিষ্ক্রিয়

export default function GameWallet() {
  const { user, refresh: refreshUser } = useAuth();
  const path = usePathname() || "/games";
  const inGame = path.replace(/\/+$/, "") !== "/games"; // /games তালিকা পেজে পয়েন্ট জমা হয় না, শুধু ওয়ালেট দেখায়
  const gameName = path.split("/").filter(Boolean)[1] || "game";
  const [g, setG] = useState<GameSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState("");
  const [msg, setMsg] = useState("");
  const pending = useRef(0);
  const lastTouch = useRef(Date.now());
  const busy = useRef(false);

  const refresh = useCallback(async () => { try { setG(await loadGame()); } catch { /* ignore */ } }, []);
  useEffect(() => { if (user) refresh(); }, [user, refresh]);
  // রিয়েলটাইম: ট্যাব খোলা থাকলে প্রতি ১৫ সেকেন্ডে ও ট্যাবে ফিরলে পয়েন্ট/টাকা নতুন করে আনে
  useEffect(() => {
    if (!user) return;
    const f = () => { if (document.visibilityState === "visible") refresh(); };
    const t = setInterval(f, 15_000);
    document.addEventListener("visibilitychange", f); window.addEventListener("focus", f);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); window.removeEventListener("focus", f); };
  }, [user, refresh]);

  const flush = useCallback(async () => {
    if (busy.current || !pending.current || !user) return;
    busy.current = true;
    const n = Math.min(20, pending.current);
    try {
      const r = await sendPoints(gameName, n);
      // সার্ভার যত পয়েন্ট দিল তত বাদ; একটুও না দিলে (খুব তাড়াতাড়ি পাঠানো) পরের ট্যাপে আবার চেষ্টা — হারায় না; দৈনিক সীমা শেষ হলে জমা বন্ধ
      const given = typeof r.given === "number" ? r.given : n;
      pending.current = r.today.points >= r.today.max_points ? 0 : Math.min(20, Math.max(0, pending.current - given));
      setG(r);
    } catch { /* ইন্টারনেট না থাকলে পরে আবার চেষ্টা */ }
    busy.current = false;
  }, [gameName, user]);

  useEffect(() => {
    if (!user || !inGame) return;
    const touch = () => { lastTouch.current = Date.now(); };
    const evs = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"] as const;
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const bonus = (e: Event) => { const n = Number((e as CustomEvent).detail) || 0; if (n > 0) pending.current += Math.min(20, Math.floor(n)); };
    window.addEventListener("game-points", bonus);
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastTouch.current < IDLE_MS) pending.current += 1;
      flush();
    }, TICK_MS);
    return () => { evs.forEach((e) => window.removeEventListener(e, touch)); window.removeEventListener("game-points", bonus); clearInterval(t); };
  }, [user, inGame, flush]);

  const doTransfer = async () => {
    setMsg("");
    const a = Number(amt);
    if (!(a > 0)) return setMsg("পরিমাণ লিখুন");
    try { setG(await transferGame(a)); setAmt(""); setMsg("✅ সাধারণ ওয়ালেটে ট্রান্সফার হয়েছে"); refreshUser(); } catch (e) { setMsg((e as Error).message || "ট্রান্সফার হয়নি"); }
  };

  // /games তালিকা পেজে হেডারেই ইউজার, ছবি ও কয়েন দেখায় — তাই এখানে ভাসমান পিল নেই। গেমের ভেতরে পিল থাকে (পয়েন্ট গোনা ও ওয়ালেট প্যানেল এর মাধ্যমেই)
  if (!inGame) return null;
  if (!user) {
    return (
      <Link href="/login?next=/games" style={pill}>🎮 লগইন করলে পয়েন্ট জমবে</Link>
    );
  }

  return (
    <>
      <button onClick={() => { setOpen((v) => !v); refresh(); }} style={pill} aria-label="গেম ওয়ালেট">
        🎮 {bnum(g?.today.points ?? 0)} পয়েন্ট · {gtk(g?.balance ?? 0)}
      </button>
      {open && (
        <div style={panel} role="dialog" aria-label="গেম ওয়ালেট">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: 16 }}>🎮 গেম ওয়ালেট</b>
            <button onClick={() => setOpen(false)} style={{ background: "none", border: 0, color: "#fff", fontSize: 20 }} aria-label="বন্ধ">✕</button>
          </div>
          <div style={{ ...box, marginTop: 10 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>গেমের টাকা (সাধারণ ওয়ালেট থেকে আলাদা)</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#7CFF6B" }}>{gtk(g?.balance ?? 0)}</div>
          </div>
          <div style={{ ...box, marginTop: 8 }}>
            <div>আজকের পয়েন্ট: <b>{bnum(g?.today.points ?? 0)}</b> / {bnum(g?.today.max_points ?? 0)}</div>
            <div>আজকের রেট: <b>{gtk(g?.today.rate ?? 0.2)}</b> প্রতি পয়েন্ট {g && g.today.rate !== g.base_rate ? (g.today.rate > g.base_rate ? "📈 বেশি" : "📉 কম") : ""}</div>
            <div>আনুমানিক আজকের টাকা: <b>{gtk(g?.today.estimate ?? 0)}</b></div>
            <div style={{ opacity: 0.7, fontSize: 12, marginTop: 4 }}>রাত ১২টার পর আজকের পয়েন্ট টাকা হয়ে গেম ওয়ালেটে জমা হবে।</div>
          </div>
          <div style={{ ...box, marginTop: 8 }}>
            <div style={{ fontSize: 13, marginBottom: 6 }}>সাধারণ ওয়ালেটে নিন (সর্বনিম্ন {gtk(g?.min_transfer ?? 50)})</div>
            <div style={{ display: "flex", gap: 6 }}>
              <input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" placeholder="টাকা" style={{ flex: 1, minWidth: 0, borderRadius: 8, border: "1px solid #fff3", background: "#0006", color: "#fff", padding: "8px 10px" }} />
              <button onClick={doTransfer} style={{ borderRadius: 8, border: 0, background: "linear-gradient(135deg,#ffd54f,#ff9800)", color: "#222", fontWeight: 800, padding: "8px 12px" }}>নিন</button>
            </div>
            {msg && <div style={{ fontSize: 12, marginTop: 6 }}>{msg}</div>}
          </div>
          {!!g?.history.length && (
            <div style={{ ...box, marginTop: 8, maxHeight: 130, overflow: "auto", fontSize: 12 }}>
              <b>আগের দিন</b>
              {g.history.slice(0, 10).map((h) => (
                <div key={h.day} style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span>{h.day}</span><span>{bnum(h.points)} পয়েন্ট × {gtk(h.rate)}</span><b style={{ color: "#7CFF6B" }}>{gtk(h.amount)}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

const pill: React.CSSProperties = {
  position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: 8, zIndex: 2147483000,
  background: "#000b", color: "#fff", border: "1px solid #fff4", borderRadius: 999, padding: "6px 12px",
  fontSize: 13, fontWeight: 700, backdropFilter: "blur(6px)", textDecoration: "none", cursor: "pointer",
};
const panel: React.CSSProperties = {
  position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 46px)", left: 8, zIndex: 2147483001, width: "min(340px, calc(100vw - 16px))",
  background: "#0b1220f2", color: "#fff", border: "1px solid #fff3", borderRadius: 16, padding: 14, boxShadow: "0 12px 40px #000a", backdropFilter: "blur(10px)",
};
const box: React.CSSProperties = { background: "#ffffff12", borderRadius: 12, padding: 10 };
