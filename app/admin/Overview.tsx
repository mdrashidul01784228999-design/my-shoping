"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { bn, compact, fdate, ORDER_STATUS, tk, type Order } from "@/lib/format";
import { Area, Bars, Donut, Progress } from "./charts";
import { ProductName, Thumb } from "./ItemCell";
import type { Tab } from "./tabs";
import type { Live } from "./useLiveOrders";
import type { Stats } from "./useStats";

const ST_COLOR: Record<string, string> = { completed: "#22c993", shipped: "#1d9bf0", confirmed: "#8b5cf6", pending: "#f5b942" };
const dm = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;

/** ড্যাশবোর্ড — সব ডেটা লাইভ: পরিসংখ্যান প্রতি ১৫ সেকেন্ডে, অর্ডার প্রতি ১০ সেকেন্ডে আপডেট হয় */
export default function Overview({ s, err, upd, go, live }: { s: Stats | null; err: string; upd: string; go: (t: Tab) => void; live: Live | null }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState("");

  const load = useCallback(async () => { try { setOrders((await api("/admin/orders", { silent: true })).orders); } catch { /* স্ট্যাটসের এরর উপরে দেখানো হয় */ } }, []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const shown = useMemo(() => orders.filter((o) => !tab || o.status === tab).slice(0, 6), [orders, tab]);
  const counts = useMemo(() => orders.reduce<Record<string, number>>((a, o) => { a[o.status] = (a[o.status] ?? 0) + 1; return a; }, {}), [orders]);

  if (!s) return <p className={err ? "text-sm text-[var(--red)]" : "muted"}>{err || "লোড হচ্ছে…"}</p>;

  const b = s.business, m = s.month;
  const expected = Object.values(m.by_status ?? {}).reduce((a, v) => a + Number(v), 0);
  const parts = Object.keys(ST_COLOR).map((k) => ({ k, v: Number(m.by_status?.[k] ?? 0), c: ST_COLOR[k] }));
  const day = new Date().getDate();
  const avg = m.revenue / Math.max(1, day);
  const last14 = s.sales.slice(-14);
  const growth = m.last_revenue > 0 ? ((m.revenue - m.last_revenue) / m.last_revenue) * 100 : null;
  const goalPct = m.goal > 0 ? Math.round((m.revenue / m.goal) * 100) : 0;
  const donePct = m.orders ? Math.round((m.completed / m.orders) * 100) : 0;
  const liability = Math.max(0, b.reward_paid + b.share_paid - b.withdrawn);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h1 className="text-xl font-extrabold">ই-কমার্স ড্যাশবোর্ড</h1><p className="muted text-xs">হোম · ড্যাশবোর্ড</p></div>
        <span className="muted inline-flex items-center gap-1.5 text-xs"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--green)]" />লাইভ · আপডেট {upd}</span>
      </div>
      {err && <p className="text-sm text-[var(--red)]">{err}</p>}

      <LiveOrders live={live} go={go} />

      {/* করণীয় */}
      <section className="grid gap-3 sm:grid-cols-3" aria-label="করণীয়">
        <Todo icon="📦" t="নতুন অর্ডার" n={b.pending_orders} hint={b.pending_orders ? "কনফার্ম করুন" : "সব দেখা হয়েছে ✓"} onClick={() => go("orders")} />
        <Todo icon="🛍️" t="অনুমোদনের অপেক্ষায় পণ্য" n={b.pending_products} hint={b.pending_products ? "ইউজারের আপলোড — দেখুন" : "কিছু বাকি নেই ✓"} onClick={() => go("products")} />
        <Todo icon="💸" t="উইথড্র অনুরোধ" n={b.pending_withdrawals} hint={b.pending_withdrawals ? `মোট ${tk(b.pending_withdraw_amount)} পাঠাতে হবে` : "কোনো অনুরোধ নেই ✓"} onClick={() => go("withdrawals")} />
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.25fr]">
        {/* প্রত্যাশিত আয় */}
        <Card>
          <Head t="এই মাসের প্রত্যাশিত আয়" sub="বাতিল বাদে সব অর্ডার" />
          <p className="mt-2 text-2xl font-extrabold sm:text-3xl"><span className="muted mr-1 align-top text-base">৳</span>{Math.round(expected).toLocaleString("en-US")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Donut parts={parts} size={112} label="অর্ডারের অবস্থা অনুযায়ী আয়" />
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {parts.map((p) => <li key={p.k} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: p.c }} />{ORDER_STATUS[p.k]?.label}</span><b>{tk(p.v)}</b></li>)}
            </ul>
          </div>
        </Card>

        {/* গড় দৈনিক বিক্রি */}
        <Card>
          <Head t="গড় দৈনিক বিক্রি" sub="সম্পন্ন অর্ডার · গত ১৪ দিন" />
          <p className="mt-2 text-2xl font-extrabold sm:text-3xl"><span className="muted mr-1 align-top text-base">৳</span>{Math.round(avg).toLocaleString("en-US")}</p>
          <div className="mt-5"><Bars values={last14.map((d) => d.revenue)} labels={last14.map((d) => dm(d.date))} fmt={tk} height={110} /></div>
        </Card>

        {/* এই মাসের বিক্রি */}
        <Card className="md:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1">
          <Head t="এই মাসের বিক্রি" sub="সম্পন্ন অর্ডার" />
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl"><span><span className="muted mr-1 align-top text-base">৳</span>{Math.round(m.revenue).toLocaleString("en-US")}</span>
            {growth !== null && <span className={`adm-pill ${growth >= 0 ? "up" : "down"}`}>{growth >= 0 ? "↑" : "↓"} {Math.abs(growth).toFixed(1)}%</span>}</p>
          <p className="muted mt-1 text-xs">{m.goal > m.revenue ? `লক্ষ্যে পৌঁছাতে আরও ${tk(m.goal - m.revenue)} বাকি` : "🎉 মাসিক লক্ষ্য পূরণ হয়েছে"}</p>
          <div className="mt-4"><Area values={s.sales.map((d) => d.revenue)} labels={s.sales.map((d) => dm(d.date))} fmt={tk} yFmt={(n) => "৳" + compact(n)} height={260} /></div>
          <div className="mt-4"><div className="flex justify-between text-xs"><span className="muted">লক্ষ্য {tk(m.goal)}</span><b>{goalPct}%</b></div><div className="mt-1.5"><Progress pct={goalPct} /></div></div>
        </Card>

        {/* এই মাসের অর্ডার */}
        <Card>
          <p className="text-2xl font-extrabold sm:text-3xl">{bn(m.orders)}</p>
          <p className="muted text-xs">এই মাসের অর্ডার</p>
          <div className="mt-6 flex justify-between text-xs"><span className="muted">সম্পন্ন {bn(m.completed)}টি</span><b>{donePct}%</b></div>
          <div className="mt-1.5"><Progress pct={donePct} /></div>
        </Card>

        {/* নতুন কাস্টমার */}
        <Card>
          <p className="text-2xl font-extrabold sm:text-3xl">{bn(m.new_users)}</p>
          <p className="muted text-xs">এই মাসে নতুন ব্যবহারকারী · মোট {bn(b.users)}</p>
          <p className="muted mt-5 text-xs">সর্বশেষ যোগ দিয়েছেন</p>
          <div className="mt-2 flex items-center">
            {s.recent_customers.map((n, i) => <span key={i} title={n} className="-ml-2 grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--surface)] text-sm font-bold first:ml-0" style={{ background: `hsl(${(i * 67 + 200) % 360} 55% 38%)` }}>{n[0]}</span>)}
            {b.users - s.recent_customers.length > 0 && <span className="-ml-2 grid h-9 min-w-9 place-items-center rounded-full border-2 border-[var(--surface)] bg-[var(--track)] px-1.5 text-[11px] font-bold">+{b.users - s.recent_customers.length}</span>}
          </div>
        </Card>

        {/* সাম্প্রতিক অর্ডার */}
        <Card className="md:col-span-2 xl:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold">সাম্প্রতিক অর্ডার</h2><button className="btn btn-ghost btn-sm" onClick={() => go("orders")}>সব দেখুন →</button></div>
          <div className="mt-4 flex gap-2 overflow-x-auto">
            {[["", "সব", orders.length] as const, ...Object.keys(ST_COLOR).map((k) => [k, ORDER_STATUS[k].label, counts[k] ?? 0] as const)].map(([k, l, n]) => (
              <button key={k} onClick={() => setTab(k)} className={`adm-tab min-w-20 ${tab === k ? "on" : ""}`}><b className="text-base">{n}</b>{l}</button>
            ))}
          </div>
          <div className="table-wrap mt-3">
            <table className="tbl"><thead><tr><th>পণ্য</th><th>পিস</th><th>মূল্য</th><th>মোট</th></tr></thead><tbody>
              {shown.map((o) => {
                const first = o.items[0], pcs = o.items.reduce((a, i) => a + i.qty, 0);
                return (
                  <tr key={o.id}>
                    <td><div className="flex items-center gap-3"><Thumb it={first} size={40} /><div className="min-w-0"><p className="flex items-center gap-1 font-semibold">{first ? <ProductName it={first} /> : "—"}{o.items.length > 1 && <span className="muted shrink-0 font-normal"> +{o.items.length - 1}</span>}</p><p className="muted text-xs">{o.order_no} · {fdate(o.created_at)}</p></div></div></td>
                    <td>x{pcs}</td><td>{tk(o.subtotal)}</td><td className="font-bold">{tk(o.total)}</td>
                  </tr>
                );
              })}
            </tbody></table>
            {!shown.length && <p className="muted p-4 text-sm">এই অবস্থায় কোনো অর্ডার নেই।</p>}
          </div>
        </Card>

        {/* ভিজিটর */}
        <Card>
          <div className="flex items-start justify-between"><Head t="ভিজিটর (১৪ দিন)" sub="সব পেজের ভিউ" /><span className="badge b-green"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--green)]" />{bn(s.online)} অনলাইন</span></div>
          <p className="mt-2 text-2xl font-extrabold sm:text-3xl">{bn(s.views.today)} <span className="muted text-sm font-normal">আজকের ভিউ · {bn(s.visitors_today)} ভিজিটর</span></p>
          <div className="mt-3"><Area values={s.series.map((d) => d.views)} labels={s.series.map((d) => dm(d.date))} color="var(--accent)" height={170} /></div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-[var(--surface-2)] p-2"><p className="muted">গতকাল</p><b>{compact(s.views.yesterday)}</b></div>
            <div className="rounded-lg bg-[var(--surface-2)] p-2"><p className="muted">৭ দিন</p><b>{compact(s.views.last7)}</b></div>
            <div className="rounded-lg bg-[var(--surface-2)] p-2"><p className="muted">মোট</p><b>{compact(s.views.total)}</b></div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <Head t="সবচেয়ে বেশি বিক্রিত পণ্য" sub="সব সময়" />
          <ul className="mt-3 space-y-2.5 text-sm">
            {s.top_products.length ? s.top_products.slice(0, 6).map((p, i) => (
              <li key={p.name} className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--surface-2)] text-xs font-bold">{i + 1}</span><span className="line-clamp-1 flex-1">{p.name}</span><span className="muted whitespace-nowrap">{Number(p.qty)} পিস · {tk(Number(p.amount))}</span></li>
            )) : <li className="muted">এখনও কোনো বিক্রি নেই</li>}
          </ul>
        </Card>
        <Card>
          <Head t="এখন কোন পেজে কারা আছে" sub="লাইভ" />
          <ul className="mt-3 space-y-2 text-sm">
            {s.online_pages.length ? s.online_pages.map((p) => <li key={p.path} className="flex justify-between gap-2"><span className="line-clamp-1">{p.path}</span><b>{p.n}</b></li>) : <li className="muted">এই মুহূর্তে কেউ অনলাইনে নেই</li>}
          </ul>
        </Card>
      </div>

      {/* টাকার হিসাব */}
      <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-4">
        <Kpi t="মোট সম্পন্ন বিক্রি" v={tk(b.revenue)} />
        <Kpi t="ক্রেতার ক্যাশব্যাক দেওয়া" v={tk(b.reward_paid)} />
        <Kpi t="শেয়ার + আপলোডার প্রফিট দেওয়া" v={tk(b.share_paid)} />
        <Kpi t="এ পর্যন্ত উইথড্র পরিশোধ" v={tk(b.withdrawn)} />
        <Kpi t="ওয়ালেটে জমা (দায়)" v={tk(liability)} warn />
        <Kpi t="পেন্ডিং উইথড্র" v={`${bn(b.pending_withdrawals)} টি · ${tk(b.pending_withdraw_amount)}`} warn={b.pending_withdrawals > 0} />
        <Kpi t="মোট পণ্য" v={bn(s.counts.products)} />
        <Kpi t="মোট অর্ডার" v={bn(b.orders)} />
      </section>
    </div>
  );
}

const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`card min-w-0 p-4 sm:p-5 ${className}`}>{children}</div>;
const Head = ({ t, sub }: { t: string; sub?: string }) => <div><h2 className="font-bold">{t}</h2>{sub && <p className="muted text-xs">{sub}</p>}</div>;
const Kpi = ({ t, v, warn }: { t: string; v: string; warn?: boolean }) => <div className="card p-4"><p className="muted text-xs">{t}</p><p className={`mt-1 text-base font-extrabold sm:text-lg ${warn ? "text-[var(--gold)]" : ""}`}>{v}</p></div>;
function Todo({ icon, t, n, hint, onClick }: { icon: string; t: string; n?: number; hint: string; onClick: () => void }) {
  const hot = !!n && n > 0;
  return (
    <button onClick={onClick} className={`card flex items-center gap-3 p-4 text-left transition hover:brightness-125 ${hot ? "!border-[var(--gold)]/50" : ""}`}>
      <span className="text-2xl">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{t}</span><span className="muted block truncate text-xs">{hint}</span></span>
      {n !== undefined && <span className={`grid h-8 min-w-8 place-items-center rounded-full px-2 text-sm font-extrabold ${hot ? "bg-[var(--gold)] text-white" : "bg-[var(--track)]"}`}>{n}</span>}
    </button>
  );
}

const ago = (d: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  return m < 1 ? "এইমাত্র" : m < 60 ? `${bn(m)} মিনিট আগে` : m < 1440 ? `${bn(Math.floor(m / 60))} ঘণ্টা আগে` : fdate(d);
};

/** 🔴 লাইভ অর্ডার: কাউন্টার + সর্বশেষ ৫টি অর্ডার (পণ্যের ছবি ও লিংকসহ) — নতুন অর্ডার এলে হাইলাইট হয় */
function LiveOrders({ live, go }: { live: Live | null; go: (t: Tab) => void }) {
  if (!live) return <div className="card h-40 animate-pulse" aria-hidden="true" />;
  const cells: [string, string | number, string?][] = [
    ["আজকের অর্ডার", bn(live.today)], ["অপেক্ষায় (পেন্ডিং)", bn(live.pending), live.pending ? "text-[var(--gold)]" : ""],
    ["আজকের বিক্রি", tk(live.today_revenue)], ["মোট অর্ডার", bn(live.total)],
  ];
  return (
    <section className="card min-w-0 overflow-hidden !p-0" aria-label="লাইভ অর্ডার" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2.5 font-bold">
          <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--green)] opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--green)]" /></span>
          লাইভ অর্ডার
          {live.fresh > 0 && <span className="adm-pill up">+{bn(live.fresh)} নতুন</span>}
        </h2>
        <button className="btn btn-ghost btn-sm" onClick={() => go("orders")}>সব অর্ডার →</button>
      </div>
      <div className="grid grid-cols-2 gap-px bg-[var(--line)] sm:grid-cols-4">
        {cells.map(([t, v, cls]) => (
          <div key={t} className="bg-[var(--surface)] p-4 sm:px-5"><p className="muted text-xs">{t}</p><p className={`mt-1 text-xl font-extrabold sm:text-2xl ${cls ?? ""}`}><span key={String(v)} className="adm-bump">{v}</span></p></div>
        ))}
      </div>
      <ul className="divide-y divide-[var(--line)]">
        {live.latest.length ? live.latest.map((o) => {
          const st = ORDER_STATUS[o.status];
          return (
            <li key={o.id} className={`flex items-center gap-3 px-4 py-3 sm:px-5 ${o.id > live.baseline ? "adm-new" : ""}`}>
              <span className="flex shrink-0 items-center">
                {o.items.slice(0, 3).map((it, i) => <span key={i} className={i ? "-ml-3" : ""}><Thumb it={it} size={42} /></span>)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm font-semibold">
                  {o.items.slice(0, 2).map((it, i) => <span key={i} className="inline-flex min-w-0 max-w-full items-center">{i > 0 && <span className="muted mr-1.5">,</span>}<ProductName it={it} /></span>)}
                  {o.items.length > 2 && <span className="muted font-normal">+{o.items.length - 2}</span>}
                </p>
                <p className="muted text-xs">{o.order_no} · {o.name} · {ago(o.created_at)}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-extrabold">{tk(o.total)}</p>
                {st && <span className={`badge ${st.cls}`}>{st.label}</span>}
              </div>
            </li>
          );
        }) : <li className="muted p-5 text-sm">এখনও কোনো অর্ডার আসেনি।</li>}
      </ul>
    </section>
  );
}
