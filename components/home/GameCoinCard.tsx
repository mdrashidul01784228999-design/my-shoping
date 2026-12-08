"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Providers";
import { bnum, gtk, loadGame, type GameSummary } from "@/lib/game";
import "./home.css";

/** গেম খেলুন → কয়েন (পয়েন্ট) জমান → রাত ১২টার পর টাকা হয়ে আলাদা গেম ওয়ালেটে। লগইন থাকলে আজকের কয়েন ও ব্যালেন্স দেখায় */
export default function GameCoinCard() {
  const { user } = useAuth();
  const [g, setG] = useState<GameSummary | null>(null);

  useEffect(() => {
    if (!user) { setG(null); return; }
    let live = true;
    loadGame().then((r) => { if (live) setG(r); }).catch(() => { /* দেখাতে না পারলে শুধু বাটন থাকবে */ });
    return () => { live = false; };
  }, [user]);

  return (
    <section className="sh-game" aria-label="গেম খেলুন, কয়েন জমান">
      <div className="sh-coins" aria-hidden>
        <i className="c1">৳</i><i className="c2">৳</i><i className="c3">৳</i><i className="c4">৳</i>
        <span className="sh-pad">🎮</span>
      </div>
      <div className="sh-game-txt">
        <h2>🪙 গেম খেলুন, <span>কয়েন জমান</span></h2>
        <p>গেম খেললেই কয়েন জমে। রাত ১২টার পর কয়েন টাকা হয়ে আপনার আলাদা গেম ওয়ালেটে যোগ হয়{g ? <> — আজকের রেট প্রতি কয়েন <b>{gtk(g.today.rate)}</b></> : " — প্রতি কয়েন ২০ পয়সা (রেট মাঝে মাঝে কম-বেশি হয়)"}।</p>
        {user && g ? (
          <div className="sh-game-stats">
            <div><small>আজকের কয়েন</small><b>{bnum(g.today.points)}<em> / {bnum(g.today.max_points)}</em></b></div>
            <div><small>আজকের আনুমানিক</small><b>{gtk(g.today.estimate)}</b></div>
            <div><small>গেম ওয়ালেট</small><b>{gtk(g.balance)}</b></div>
          </div>
        ) : !user ? (
          <p className="sh-game-note">লগইন করলে আপনার কয়েন ও গেম ওয়ালেট এখানেই দেখতে পাবেন।</p>
        ) : null}
      </div>
      <div className="sh-game-cta">
        <Link href="/games" className="sh-btn-y">🎮 এখনই খেলুন →</Link>
        {user ? <Link href="/account?tab=game" className="sh-btn-o">গেম ওয়ালেট</Link> : <Link href="/login" className="sh-btn-o">লগইন করুন</Link>}
      </div>
    </section>
  );
}
