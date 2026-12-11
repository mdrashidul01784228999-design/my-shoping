"use client";

import { bn, compact, fdate } from "@/lib/format";
import { Area, Bars } from "./charts";
import type { Stats } from "./useStats";

/** পরিসংখ্যান — ভিজিটর, জনপ্রিয় পেজ, কোথা থেকে আসছে, সাম্প্রতিক ভিজিট (লাইভ) */
export default function StatsTab({ s }: { s: Stats | null }) {
  if (!s) return <p className="muted">লোড হচ্ছে…</p>;
  const lab = s.series.map((d) => `${+d.date.slice(5, 7)}/${+d.date.slice(8, 10)}`);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">পরিসংখ্যান</h1>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["🟢 এখন অনলাইনে", bn(s.online)], ["আজকের ভিউ", bn(s.views.today)], ["আজকের ভিজিটর", bn(s.visitors_today)], ["গত ৭ দিন", compact(s.views.last7)], ["গত ৩০ দিন", compact(s.views.last30)]].map(([t, v]) => (
          <div key={t} className="card p-4"><p className="muted text-xs">{t}</p><p className="mt-1 text-2xl font-extrabold">{v}</p></div>
        ))}
      </section>
      <section aria-label="ইউনিক ও ইউজার ভিজিটর" className="grid gap-3 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">👤 ইউনিক ভিজিটর <span className="muted text-xs font-normal">(একই ডিভাইস একবার)</span></h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["আজ", s.unique_visitors.today], ["৭ দিন", s.unique_visitors.last7], ["৩০ দিন", s.unique_visitors.last30], ["মোট", s.unique_visitors.total]].map(([t, v]) => (
              <div key={t as string} className="vis-box"><p className="muted text-xs">{t}</p><p className="text-xl font-extrabold">{compact(v as number)}</p></div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">🔑 ইউজার ভিজিটর <span className="muted text-xs font-normal">(লগইন করা আলাদা ইউজার)</span></h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[["এখন অনলাইন", s.user_visitors.online], ["আজ", s.user_visitors.today], ["৭ দিন", s.user_visitors.last7], ["৩০ দিন", s.user_visitors.last30], ["মোট", s.user_visitors.total]].map(([t, v]) => (
              <div key={t as string} className="vis-box"><p className="muted text-xs">{t}</p><p className="text-xl font-extrabold">{compact(v as number)}</p></div>
            ))}
          </div>
          <p className="muted mt-3 text-xs">আজ অতিথি (লগইন ছাড়া) ভিজিটর: <b className="text-[var(--text)]">{bn(s.user_visitors.guests_today)}</b></p>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5"><h2 className="font-bold">পেজ ভিউ (১৪ দিন)</h2><div className="mt-3"><Area values={s.series.map((d) => d.views)} labels={lab} color="var(--accent)" height={200} /></div></div>
        <div className="card p-5"><h2 className="font-bold">ইউনিক ভিজিটর (১৪ দিন)</h2><div className="mt-6"><Bars values={s.series.map((d) => d.visitors)} labels={lab} height={150} color="#22c993" /></div>
          <h3 className="mt-5 text-sm font-bold">ইউজার ভিজিটর (১৪ দিন)</h3><div className="mt-5"><Bars values={s.series.map((d) => d.users ?? 0)} labels={lab} height={90} color="#7c3aed" /></div></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <List t="জনপ্রিয় পেজ (৩০ দিন)" rows={s.top_pages.map((p) => [p.path, p.n])} />
        <List t="কোথা থেকে আসছে" rows={s.top_referrers.map((p) => [p.referrer, p.n])} />
        <div className="card p-5"><h2 className="font-bold">সাম্প্রতিক ভিজিট</h2>
          <ul className="mt-3 space-y-2 text-xs">{s.recent.length ? s.recent.map((r, i) => <li key={i} className="flex justify-between gap-2"><span className="line-clamp-1">{r.path}</span><span className="muted whitespace-nowrap">{fdate(r.created_at)}</span></li>) : <li className="muted">এখনও কোনো ভিজিট নেই</li>}</ul></div>
      </div>
    </div>
  );
}

function List({ t, rows }: { t: string; rows: [string, number][] }) {
  return (
    <div className="card p-5"><h2 className="font-bold">{t}</h2>
      <ul className="mt-3 space-y-2 text-sm">{rows.length ? rows.map(([k, n]) => <li key={k} className="flex justify-between gap-2"><span className="line-clamp-1">{k}</span><b>{n}</b></li>) : <li className="muted">কোনো তথ্য নেই</li>}</ul></div>
  );
}
