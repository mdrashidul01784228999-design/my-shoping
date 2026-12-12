"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Providers";
import { bnum, gtk, loadGame, type GameSummary } from "@/lib/game";

const Coin = ({ s, x, y, d, dl }: { s: number; x: string; y: string; d: number; dl: number }) => (
  <span className="coin3d" style={{ "--s": `${s}px`, "--x": x, "--y": y, "--d": `${d}s`, "--dl": `${dl}s` } as React.CSSProperties} aria-hidden>
    <span className="e e3" /><span className="e e2" /><span className="e e1" />
    <span className="f">৳</span><span className="f b">৳</span>
  </span>
);

/** হোম: গেম খেলে কয়েন (পয়েন্ট) জমানোর রঙিন সেকশন — 3D ঘূর্ণায়মান কয়েন, আজকের রেট, লগইন করা থাকলে নিজের কয়েন ও গেম-ওয়ালেট */
export default function GameCoins({ rate, maxPoints }: { rate?: number | null; maxPoints?: number | null }) {
  const { user } = useAuth();
  const [g, setG] = useState<GameSummary | null>(null);
  useEffect(() => { if (!user) { setG(null); return; } loadGame().then(setG).catch(() => {}); }, [user]);

  return (
    <section className="hm-game" aria-label="গেম খেলুন ও কয়েন জমান">
      <div className="grid-bg" />
      <div className="hm-game-in">
        <div>
          <p className="badge" style={{ background: "rgba(255,255,255,.16)", color: "#ffe27a", borderColor: "rgba(255,255,255,.3)" }}>🎮 গেম জোন</p>
          <h2 className="mt-3">গেম খেলুন, <em>কয়েন জমান</em>, টাকা জিতুন!</h2>
          <p className="lead">যত বেশি খেলবেন তত কয়েন (পয়েন্ট) জমবে। রাত ১২টার পর কয়েন টাকা হয়ে আপনার আলাদা গেম ওয়ালেটে যোগ হয়। রেট প্রতিদিন কম-বেশি হতে পারে।</p>
          <div className="hm-steps">
            <div><i>🎯</i>গেম খেলুন</div>
            <div><i>🪙</i>কয়েন জমান</div>
            <div><i>💰</i>রাত ১২টায় টাকা</div>
          </div>
          <div className="stats">
            {typeof rate === "number" && rate > 0 && <span className="stat">📈 আজকের রেট <b>প্রতি কয়েন {gtk(rate)}</b></span>}
            {!!maxPoints && <span className="stat">⏱️ দৈনিক সর্বোচ্চ <b>{bnum(maxPoints)}</b> কয়েন</span>}
            {user && g && <span className="stat">🪙 আজ আপনার <b>{bnum(g.today.points)}</b> কয়েন</span>}
            {user && g && <span className="stat">👛 গেম ওয়ালেট <b>{gtk(g.balance)}</b></span>}
          </div>
          <div className="acts">
            <Link href="/games" className="btn btn-play">🎮 এখনই খেলুন →</Link>
            {user ? <Link href="/account?tab=game" className="btn btn-line">👛 গেম ওয়ালেট</Link> : <Link href="/login?next=/games" className="btn btn-line">লগইন করে কয়েন জমান</Link>}
          </div>
        </div>
        <div className="hm-coins" aria-hidden>
          <Coin s={120} x="50%" y="48%" d={6} dl={0} />
          <Coin s={70} x="14%" y="22%" d={4.5} dl={-1} />
          <Coin s={56} x="86%" y="24%" d={5.5} dl={-2} />
          <Coin s={52} x="22%" y="82%" d={5} dl={-3} />
          <Coin s={64} x="82%" y="80%" d={4} dl={-1.5} />
        </div>
      </div>
    </section>
  );
}
