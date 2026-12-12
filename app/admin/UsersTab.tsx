"use client";

import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate, tk } from "@/lib/format";
import { Area, Bars, Donut } from "./charts";
import BlockModal from "./BlockModal";

type U = {
  id: string; name: string; phone: string | null; email: string | null; role: string; balance: number;
  products_count: number; orders_count: number; referrals_count: number; joined: string;
  is_blocked: boolean; blocked_reason: string | null; blocked_at?: string | null; device_accounts?: number;
};
type UStats = {
  total: number; active: number; blocked: number; today: number; week: number; month: number; sellers: number; buyers: number; referred: number;
  series: { date: string; new: number; total: number }[];
  referrals: { pending: number; paid: number; fake: number; paid_amount: number };
  top_referrers: { id: string; name: string; total: number; paid: number; fake: number }[];
};

const day = (d: string) => new Date(d).toLocaleDateString("bn-BD", { day: "numeric", month: "short" });
const Kpi = ({ t, v, c }: { t: string; v: number | string; c?: string }) => (
  <div className="card p-4"><p className="muted text-xs">{t}</p><p className={`mt-1 text-2xl font-extrabold ${c ?? ""}`}>{typeof v === "number" ? bn(v) : v}</p></div>
);

/** ইউজার তালিকা + ইউজার চার্ট + ব্লক/আনব্লক */
export default function UsersTab() {
  const [list, setList] = useState<U[]>([]);
  const [st, setSt] = useState<UStats | null>(null);
  const [q, setQ] = useState("");
  const [flt, setFlt] = useState<"" | "active" | "blocked" | "sellers">("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [toBlock, setToBlock] = useState<U | null>(null); // কারণ লেখার ডায়ালগ

  const load = useCallback(async () => {
    try {
      const [u, s] = await Promise.all([api("/admin/users"), api("/admin/users/stats", { silent: true })]);
      setList(u.users); setSt(s); setErr("");
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  /** ব্লক করতে কারণ বাধ্যতামূলক (ডায়ালগ), আনব্লকে শুধু নিশ্চিতকরণ */
  const doBlock = async (u: U, blocked: boolean, reason?: string) => {
    setBusy(u.id);
    try {
      await put(`/admin/users/${u.id}/block`, { blocked, reason });
      toast.success(blocked ? "ব্লক করা হয়েছে — সঙ্গে সঙ্গে লগআউট হয়ে গেছে" : "আনব্লক করা হয়েছে");
      setToBlock(null); await load();
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(""); }
  };
  /** স্টোরের মেয়াদ বাড়ানো (ফ্রি ১ মাস শেষ হলে) */
  const extend = async (u: U) => {
    const v = prompt(`${u.name} (${u.id}) এর স্টোরের মেয়াদ কত দিন বাড়াবেন? (যেমন 30; ০ = এখনই বন্ধ)`, "30");
    if (v === null) return;
    const days = Math.trunc(Number(v));
    if (!Number.isFinite(days)) return toast.error("সঠিক সংখ্যা দিন");
    setBusy(u.id);
    try { await put(`/admin/users/${u.id}/store`, { days }); toast.success("স্টোরের মেয়াদ বদলানো হয়েছে"); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(""); }
  };
  const block = (u: U) => { if (u.is_blocked) { if (confirm(`${u.name} (${u.id}) কে আনব্লক করবেন?`)) doBlock(u, false); } else setToBlock(u); };

  const f = list.filter((u) =>
    (!q || [u.id, u.name, u.phone, u.email].some((x) => String(x ?? "").toLowerCase().includes(q.toLowerCase()))) &&
    (flt === "" || (flt === "active" ? !u.is_blocked : flt === "blocked" ? u.is_blocked : u.products_count > 0)));

  return (
    <div>
      <h1 className="text-2xl font-extrabold">ব্যবহারকারী</h1>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      {st && (
        <section aria-label="ইউজার চার্ট" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
            <Kpi t="মোট ইউজার" v={st.total} /><Kpi t="আজ নতুন" v={st.today} c="text-[var(--green)]" /><Kpi t="গত ৭ দিন" v={st.week} /><Kpi t="এই মাসে" v={st.month} />
            <Kpi t="ক্রেতা (অর্ডার করেছে)" v={st.buyers} /><Kpi t="আপলোডার (পণ্য দিয়েছে)" v={st.sellers} /><Kpi t="রেফারে এসেছে" v={st.referred} /><Kpi t="ব্লক করা" v={st.blocked} c={st.blocked ? "text-[var(--red)]" : ""} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card p-4 lg:col-span-2">
              <h2 className="font-bold">মোট ইউজার বৃদ্ধি <span className="muted text-xs font-normal">(গত ৩০ দিন)</span></h2>
              <div className="mt-3"><Area values={st.series.map((s) => s.total)} labels={st.series.map((s) => day(s.date))} color="#7c3aed" fmt={(n) => `${bn(n)} জন`} /></div>
              <h3 className="mt-4 text-sm font-bold">দৈনিক নতুন ইউজার</h3>
              <div className="mt-2 pt-5"><Bars values={st.series.map((s) => s.new)} labels={st.series.map((s) => day(s.date))} height={80} color="var(--accent)" fmt={(n) => `${bn(n)} জন`} /></div>
            </div>

            <div className="space-y-4">
              <div className="card p-4">
                <h2 className="font-bold">সক্রিয় / ব্লক</h2>
                <div className="mt-3 flex items-center gap-4">
                  <Donut parts={[{ v: st.active, c: "#22c993" }, { v: st.blocked, c: "#ef4444" }]} label="সক্রিয় ও ব্লক ইউজার" />
                  <ul className="space-y-1 text-sm">
                    <li><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#22c993]" />সক্রিয় <b>{bn(st.active)}</b></li>
                    <li><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#ef4444]" />ব্লক <b>{bn(st.blocked)}</b></li>
                  </ul>
                </div>
              </div>
              <div className="card p-4">
                <h2 className="font-bold">রেফার</h2>
                <p className="muted mt-1 text-xs">যাচাইয়ের অপেক্ষায় <b className="text-[var(--gold)]">{bn(st.referrals.pending)}</b> · বোনাস দেওয়া <b className="text-[var(--green)]">{bn(st.referrals.paid)}</b> ({tk(st.referrals.paid_amount)}) · ফেক <b className="text-[var(--red)]">{bn(st.referrals.fake)}</b></p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {st.top_referrers.length ? st.top_referrers.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2"><span className="min-w-0 truncate"><span className="badge b-violet mr-1">{t.id}</span>{t.name}</span><b>{bn(t.total)} জন{t.fake ? <span className="text-[var(--red)]"> ({bn(t.fake)} ফেক)</span> : ""}</b></li>
                  )) : <li className="muted text-xs">এখনও কোনো রেফার নেই</li>}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <input className="input max-w-sm" placeholder="আইডি / নাম / ফোন দিয়ে খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ইউজার খুঁজুন" />
        {([["", "সব"], ["active", "সক্রিয়"], ["blocked", "ব্লক করা"], ["sellers", "আপলোডার"]] as const).map(([k, l]) => <button key={k} onClick={() => setFlt(k)} className={`chip ${flt === k ? "chip-on" : ""}`}>{l}</button>)}
        <span className="muted text-xs">{bn(f.length)} জন</span>
      </div>

      {toBlock && <BlockModal title={`${toBlock.name} (${toBlock.id}) কে ব্লক করবেন?`} note="ব্লক করলে সঙ্গে সঙ্গে লগআউট হবে এবং তার পণ্য সাইটে আর দেখাবে না। আনব্লক করলে সব ফিরে আসবে।" onConfirm={(reason) => doBlock(toBlock, true, reason)} onClose={() => setToBlock(null)} />}

      <div className="card table-wrap mt-3 p-2">
        <table className="tbl"><thead><tr><th>আইডি</th><th>নাম</th><th>ফোন</th><th>ওয়ালেট</th><th>পণ্য</th><th>অর্ডার</th><th>রেফার</th><th>যোগদান</th><th>অবস্থা</th></tr></thead><tbody>
          {f.map((u) => (
            <tr key={u.id} className={u.is_blocked ? "opacity-60" : ""}><td><span className="badge b-violet">{u.id}</span></td>
              <td>{u.name} {u.role === "admin" && <span className="badge b-amber">Admin</span>}</td>
              <td>{u.phone}<div className="muted text-xs">{u.email}</div></td>
              <td className="font-bold text-[var(--gold-2)]">{tk(u.balance)}</td><td>{u.products_count}</td><td>{u.orders_count}</td><td>{u.referrals_count}</td><td className="muted text-xs">{fdate(u.joined)}</td>
              <td>
                {u.role === "admin" ? <span className="muted text-xs">—</span> : (
                  <div className="flex flex-col items-start gap-1">
                    {u.is_blocked && <><span className="badge b-red">🚫 ব্লক</span>{u.blocked_reason && <span className="max-w-48 text-xs text-[var(--red)]">কারণ: {u.blocked_reason}</span>}{u.blocked_at && <span className="muted text-[11px]">{fdate(u.blocked_at)}</span>}</>}
                    {(u.device_accounts ?? 1) > 1 && <span className="badge b-amber" title="এই ইউজারের ডিভাইসে আরও অ্যাকাউন্ট আছে — ডিভাইস যাচাই ট্যাবে দেখুন">⚠️ একই ডিভাইসে {bn(u.device_accounts ?? 1)}টি অ্যাকাউন্ট</span>}
                    <button disabled={busy === u.id} onClick={() => block(u)} className={`btn btn-sm ${u.is_blocked ? "" : "btn-danger"}`}>{u.is_blocked ? "✓ আনব্লক" : "ব্লক করুন"}</button>
                    <button disabled={busy === u.id} onClick={() => extend(u)} className="btn btn-ghost btn-sm" title="স্টোরের মেয়াদ বাড়ান">🏪 স্টোর +দিন</button>
                  </div>
                )}
              </td></tr>
          ))}
        </tbody></table>
        {!f.length && <p className="muted p-4 text-sm">কোনো ইউজার পাওয়া যায়নি।</p>}
      </div>
    </div>
  );
}
