"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { gtk } from "@/lib/game";
import { bn, monthLabel, type ChatDayState, type NewsEarn } from "@/lib/mynews";

/** আয়ের পূর্ণ ভিউ: কেউ আপনার পোস্ট দেখলে পয়েন্ট; রাত ১২টার পর টাকা → গেম ওয়ালেট (রিয়েলটাইম) */
const DAY_TIP: Record<ChatDayState, string> = { before: "গোনা হয় না", active: "কথা বলেছেন ✅", missed: "বাদ গেছে ❌", today: "আজ — এখনো হয়নি", today_ok: "আজ কথা বলেছেন ✅", future: "সামনের দিন" };

/** মেসেঞ্জারের মাসিক ক্যালেন্ডার: প্রতিদিন কথা বললে মাস শেষে টাকা, একটি দিন বাদ গেলে (সীমার বাইরে) ওই মাসের টাকা নেই */
function ChatEarnBox({ c }: { c: NonNullable<NewsEarn["chat"]> }) {
  const m = c.month;
  const first = new Date(Number(m.key.slice(0, 4)), Number(m.key.slice(5, 7)) - 1, 1).getDay(); // রবি=0
  const need = Math.max(0, m.required_days - m.active_days);
  const pct = Math.min(100, Math.round((c.today.points / Math.max(1, c.today.cap)) * 100));
  return (
    <section className="mn-earn mn-chat-earn" aria-label="মেসেঞ্জার আয়">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold">💬 মেসেঞ্জারে কথা বলে আয়</h2>
        <span className={`mn-chip ${c.today.active ? "" : "amber"}`}>{c.today.active ? "✅ আজ কথা বলেছেন" : `⏳ আজ আর ${bn(Math.max(0, c.today.min_active - c.today.points))} পয়েন্ট দরকার`}</span>
      </div>
      <p className="mt-3 text-sm">আজ <b className="text-[var(--gold)]">{bn(c.today.points)}</b> / {bn(c.today.cap)} পয়েন্ট · {bn(c.today.msgs)}টি মেসেজ</p>
      <div className="mn-bar mt-2" role="progressbar" aria-valuenow={c.today.points} aria-valuemax={c.today.cap} aria-label="আজকের মেসেঞ্জার পয়েন্ট"><i style={{ width: `${pct}%` }} /></div>

      <div className={`mn-rule-box mt-4 ${m.failed ? "bad" : ""}`}>
        {m.failed
          ? <p>❌ এই মাসে {bn(m.missed)}টি দিন বাদ গেছে — <b>এই মাসের মেসেঞ্জার টাকা পাবেন না।</b> পরের মাসে আবার রোজ কথা বলুন।</p>
          : <p>🎯 {monthLabel(m.key)}: <b>{bn(m.active_days)}/{bn(m.required_days)}</b> দিন কথা বলেছেন{need > 0 ? ` — আরও ${bn(need)} দিন দরকার` : " — শর্ত পূরণ হয়েছে ✅"}। {c.min_days > 0 ? `কমপক্ষে ${bn(c.min_days)} দিন কথা বললেই হবে।` : "মাসের প্রতিটি দিন কথা বলতে হবে — একটি দিন বাদ গেলে টাকা নেই।"}</p>}
        <p className="mt-1 text-sm">মাসের পয়েন্ট <b>{bn(m.points)}</b> · আনুমানিক <b className="text-[var(--gold)]">{gtk(m.estimate)}</b> <span className="muted text-xs">(১ পয়েন্ট = {gtk(c.value)})</span></p>
      </div>

      <div className="mn-cal mt-4" role="grid" aria-label={`${monthLabel(m.key)} এর ক্যালেন্ডার`}>
        {["র", "সো", "ম", "বু", "বৃ", "শু", "শ"].map((d) => <span key={d} className="mn-cal-h" role="columnheader">{d}</span>)}
        {Array.from({ length: first }).map((_, i) => <span key={`e${i}`} />)}
        {m.days.map((d) => <span key={d.d} role="gridcell" className={`mn-cal-d ${d.s}`} title={`${bn(d.d)} তারিখ: ${DAY_TIP[d.s]}${d.p ? ` · ${bn(d.p)} পয়েন্ট` : ""}`}>{bn(d.d)}</span>)}
      </div>
      <p className="muted mt-3 text-xs">প্রতি মেসেজে +{bn(c.per_msg)} পয়েন্ট (একজনের সাথে দিনে সর্বোচ্চ {bn(c.peer_cap)}; একই লেখা বারবার পাঠালে পয়েন্ট নেই)। মাস শেষে টাকা গেম ওয়ালেটে জমা হয়।</p>

      {c.history.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-extrabold">📅 আগের মাসগুলো</h3>
          <ul className="mn-hist">
            {c.history.map((h) => (<li key={h.month}><span>{monthLabel(h.month)}</span><span>{bn(h.active_days)}/{bn(h.required_days)} দিন</span><b>{h.qualified ? gtk(h.amount) : "❌ পাননি"}</b></li>))}
          </ul>
        </div>
      )}
      <a href="/mynews/chat" className="mn-btn mn-btn-gold mn-btn-sm mt-4">💬 মেসেজ করুন</a>
    </section>
  );
}

export default function EarnBox({ d }: { d: NewsEarn | null }) {
  const [left, setLeft] = useState("");

  useEffect(() => {
    if (!d?.settle_at) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((new Date(d.settle_at).getTime() - Date.now()) / 1000));
      const p = (n: number) => String(n).padStart(2, "0");
      setLeft(`${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`);
    };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [d?.settle_at]);

  if (!d) return <div className="mn-skel" />;
  const pct = Math.min(100, Math.round((d.today.points / Math.max(1, d.today.max_points)) * 100));
  const tiles = [["📝", "পোস্ট", d.stats.posts], ["👁️", "ভিউ", d.stats.views], ["👍", "রিঅ্যাকশন", d.stats.likes], ["💬", "কমেন্ট", d.stats.comments], ["🔔", "সাবস্ক্রাইবার", d.stats.subscribers ?? 0]] as const;

  return (
    <>
    <section className="mn-earn" aria-label="মাইনিউজ আয়">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold">💰 আমার মাইনিউজ আয়</h2>
        <span className="mn-chip amber">⏳ টাকা হতে বাকি {left}</span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="mn-big">{bn(d.today.points)} <span>পয়েন্ট</span></p>
        <p className="text-right text-sm">আনুমানিক <b className="text-[var(--gold)]">{gtk(d.today.estimate)}</b><br /><span className="muted text-xs">রেট {gtk(d.today.rate)}/পয়েন্ট</span></p>
      </div>
      <div className="mn-bar mt-3" role="progressbar" aria-valuenow={d.today.points} aria-valuemax={d.today.max_points} aria-label="আজকের পয়েন্ট"><i style={{ width: `${pct}%` }} /></div>
      <p className="muted mt-1 text-xs">আজকের সীমা {bn(d.today.points)}/{bn(d.today.max_points)} · অন্য কেউ আপনার পোস্ট দেখলে +{bn(d.per_view)} পয়েন্ট (একই জনের থেকে সীমিত)</p>

      <dl className="mn-tiles mt-4">
        {tiles.map(([i, l, v]) => (<div key={l} className="mn-tile"><dt>{i} {l}</dt><dd>{bn(v)}</dd></div>))}
      </dl>

      <p className="mt-4 text-sm">📝 আজ পোস্ট: <b>{bn(d.limits.posts_today)}/{bn(d.limits.max_posts)}</b> · রাত ১২টার পর পয়েন্ট টাকা হয়ে <b>গেম ওয়ালেটে</b> জমা হয় (এখন {gtk(d.balance)}) — <Link href="/account?tab=game" className="underline">ট্রান্সফার/দেখুন →</Link></p>

      {d.history.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-extrabold">📅 আগের দিনগুলো</h3>
          <ul className="mn-hist">
            {d.history.map((h) => (<li key={h.day}><span>{new Date(h.day).toLocaleDateString("bn-BD", { day: "numeric", month: "short" })}</span><span>{bn(h.points)} পয়েন্ট</span><b>{gtk(h.amount)}</b></li>))}
          </ul>
        </div>
      )}
    </section>
    {d.chat && <ChatEarnBox c={d.chat} />}
    </>
  );
}
