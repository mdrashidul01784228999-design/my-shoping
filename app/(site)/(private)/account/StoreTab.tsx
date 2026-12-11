"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CopyLink from "@/components/CopyLink";
import { useAuth } from "@/components/Providers";
import { api, del, post, put } from "@/lib/client";
import { fdate, ORDER_STATUS, tk } from "@/lib/format";
import { toast } from "@/lib/toast";

type Status = { id: string; name: string; bio?: string | null; active: boolean; trial_days: number; days_left: number | null; expires_at?: string | null; price?: number; pay_numbers?: Record<string, string> };
type Renewal = { id: number; months: number; amount: number; method: string; trx_id?: string | null; status: "pending" | "approved" | "rejected"; note?: string | null; created_at: string };
const RSTAT: Record<string, { l: string; c: string }> = { pending: { l: "⏳ যাচাই চলছে", c: "b-amber" }, approved: { l: "✅ যুক্ত হয়েছে", c: "b-green" }, rejected: { l: "❌ বাতিল", c: "b-red" } };
type SOrder = {
  order_no: string; status: string; date: string; total: number; source?: string; next?: string[]; can_remove?: boolean;
  buyer: { name: string; phone: string; address: string; note?: string | null };
  items: { name: string; qty: number; price: number; size?: string | null; color?: string | null }[];
};

/** আমার স্টোর: নিজস্ব লিংক, ১ মাস ফ্রি মেয়াদ, এবং ওই লিংক/পণ্য থেকে আসা অর্ডার (ক্রেতার নাম, মোবাইল, ঠিকানাসহ) */
export default function StoreTab() {
  const [st, setSt] = useState<Status | null>(null);
  const [orders, setOrders] = useState<SOrder[]>([]);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { user, refresh } = useAuth();
  const [ren, setRen] = useState<Renewal[]>([]);
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState("wallet");
  const [trx, setTrx] = useState("");
  const [sender, setSender] = useState("");
  const [paying, setPaying] = useState(false);
  const [of, setOf] = useState<"all" | "new" | "landing">("all");

  const load = useCallback(async () => {
    try {
      const s: Status = await api("/my/store", { silent: true });
      setSt(s); setName((v) => v || s.name.replace(/ এর স্টোর$/, "")); setBio((v) => v || s.bio || "");
      setOrders((await api("/my/store/orders", { silent: true })).orders);
      api("/my/store/renewals", { silent: true }).then((r) => setRen(r.renewals ?? [])).catch(() => {});
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  /** ল্যান্ডিং-পেজ অর্ডার নিজে কনফার্ম/শিপ/সম্পন্ন/বাতিল করা */
  const setStatus = async (no: string, status: string) => {
    if (status === "cancelled" && !confirm(`অর্ডার ${no} বাতিল করবেন? স্টক ফেরত যাবে।`)) return;
    try { await put(`/my/store/orders/${no}/status`, { status }); toast.success(`অর্ডার ${ORDER_STATUS[status]?.label ?? status} করা হয়েছে`); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };
  /** ল্যান্ডিং অর্ডার মুছে ফেলা (চালু থাকলে স্টক ফেরত যায়) */
  const removeOrder = async (no: string) => {
    if (!confirm(`অর্ডার ${no} মুছে ফেলবেন? এটা আর ফেরানো যাবে না।`)) return;
    try { await del(`/my/store/orders/${no}`); toast.success("অর্ডার মুছে ফেলা হয়েছে"); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };
  const ACTION: Record<string, { label: string; cls: string }> = {
    confirmed: { label: "✅ অ্যাকসেপ্ট", cls: "btn-gold" }, shipped: { label: "🚚 শিপ করুন", cls: "btn-gold" }, completed: { label: "🎉 সম্পন্ন", cls: "btn-gold" }, cancelled: { label: "✕ বাতিল", cls: "btn-danger" },
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault(); setPaying(true);
    try {
      const r = await post("/my/store/renew", { months, method, trx_id: method === "wallet" ? undefined : trx.trim(), sender: method === "wallet" ? undefined : sender.trim() });
      toast.success(r.paid ? `মেয়াদ ${months.toLocaleString("bn-BD")} মাস বেড়েছে` : "পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে — অ্যাডমিন যাচাই করলে মেয়াদ বাড়বে");
      setTrx(""); setSender(""); await load(); if (r.paid) refresh?.();
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setPaying(false); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { setSt(await put("/my/store", { store_name: name.trim() || null, store_bio: bio.trim() || null })); toast.success("স্টোরের তথ্য সেভ হয়েছে"); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  if (err && !st) return <p className="text-sm text-[var(--red)]">{err}</p>;
  if (!st) return <p className="muted">লোড হচ্ছে…</p>;
  const path = `/store/${st.id}`;
  const shownOrders = orders.filter((o) => of === "all" || (of === "landing" ? o.source === "landing" : o.status === "pending"));
  const newCount = orders.filter((o) => o.status === "pending").length;
  const pct = st.days_left == null ? 100 : Math.min(100, Math.round((st.days_left / st.trial_days) * 100));

  return (
    <div className="space-y-4">
      <section className="card p-5" style={{ background: "linear-gradient(135deg, rgba(139,92,246,.18), rgba(29,155,240,.12))" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">🏪 <span className="gold-text">আমার স্টোর</span></h2>
            <p className="muted mt-1 text-sm">নিজের পণ্য আপলোড করুন; এই লিংকে যে অর্ডার করবে তার নাম, মোবাইল ও ঠিকানা আপনি এখানেই দেখবেন।</p>
          </div>
          <span className={`badge ${st.active ? "b-green" : "b-red"}`}>{st.active ? "✅ চালু" : "⏳ মেয়াদ শেষ"}</span>
        </div>
        <CopyLink path={path} name={st.name} className="mt-4" />
        <Link href={path} className="btn btn-ghost btn-sm mt-3" target="_blank">👁️ স্টোর দেখুন</Link>

        <div className="mt-4">
          <div className="flex items-center justify-between text-sm">
            <b>🎁 ১ মাস ফ্রি</b>
            <span className="muted">{st.days_left == null ? "সীমাহীন (অ্যাডমিন)" : st.active ? `${st.days_left.toLocaleString("bn-BD")} দিন বাকি` : "মেয়াদ শেষ"}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: st.active ? "linear-gradient(90deg,#22c993,#1d9bf0)" : "#ef4444" }} /></div>
          {st.expires_at && <p className="muted mt-1 text-xs">মেয়াদ: {fdate(st.expires_at)} পর্যন্ত{!st.active && " — বাড়াতে অ্যাডমিনের সাথে যোগাযোগ করুন"}</p>}
        </div>
      </section>

      {st.days_left != null && (
        <section className="card p-5" id="renew">
          <h3 className="font-extrabold">💳 মেয়াদ বাড়ান <span className="muted text-xs font-normal">— ১ মাস ফ্রির পর {tk(st.price ?? 0)} / ৩০ দিন</span></h3>
          {st.days_left <= 5 && <p className={`mt-2 rounded-xl p-2.5 text-sm ${st.active ? "bg-amber-500/10 text-amber-300" : "bg-red-500/10 text-red-300"}`}>{st.active ? `⚠️ আর ${st.days_left.toLocaleString("bn-BD")} দিন বাকি` : "⛔ মেয়াদ শেষ — আপনার স্টোর ও ল্যান্ডিং পেজ বন্ধ আছে, অর্ডার নেওয়া যাচ্ছে না"} — মেয়াদ বাড়ালে বাকি দিনের সাথে যোগ হবে।</p>}
          <form onSubmit={pay} className="mt-3 grid gap-3 md:grid-cols-3">
            <div><label className="label">কত মাস</label><select className="input" value={months} onChange={(e) => setMonths(+e.target.value)}>{[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m.toLocaleString("bn-BD")} মাস — {tk((st.price ?? 0) * m)}</option>)}</select></div>
            <div className="md:col-span-2"><label className="label">পেমেন্ট</label>
              <div className="flex flex-wrap gap-2" role="radiogroup">{[["wallet", `👛 ওয়ালেট (${tk(user?.balance ?? 0)})`], ["bkash", "bKash"], ["nagad", "Nagad"], ["rocket", "Rocket"]].map(([k, l]) => <button type="button" role="radio" aria-checked={method === k} key={k} onClick={() => setMethod(k)} className={`chip ${method === k ? "chip-on" : ""}`}>{l}</button>)}</div>
            </div>
            {method !== "wallet" && (
              <>
                <p className="muted text-sm md:col-span-3">{st.pay_numbers?.[method] ? <>এই নম্বরে <b className="text-[var(--gold)] select-all">{st.pay_numbers[method]}</b> (Send Money) করে নিচে TrxID দিন — </> : "অ্যাডমিনের কাছ থেকে নম্বর নিয়ে টাকা পাঠিয়ে নিচে TrxID দিন — "}অ্যাডমিন যাচাই করলে মেয়াদ বাড়বে।</p>
                <div><label className="label">TrxID</label><input className="input" required value={trx} onChange={(e) => setTrx(e.target.value)} maxLength={40} placeholder="যেমন 9AB3XYZ12" /></div>
                <div><label className="label">যে নম্বর থেকে পাঠিয়েছেন</label><input className="input" required type="tel" inputMode="numeric" value={sender} onChange={(e) => setSender(e.target.value)} maxLength={14} placeholder="01XXXXXXXXX" /></div>
              </>
            )}
            <div className="md:col-span-3"><button className="btn btn-gold btn-sm" disabled={paying}>{paying ? "অপেক্ষা করুন…" : method === "wallet" ? `👛 ওয়ালেট থেকে ${tk((st.price ?? 0) * months)} দিন` : "📨 পেমেন্ট জমা দিন"}</button></div>
          </form>
          {ren.length > 0 && <ul className="mt-3 space-y-1 text-xs">{ren.slice(0, 5).map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5"><span>{x.months.toLocaleString("bn-BD")} মাস · {tk(x.amount)} · {x.method}{x.trx_id ? ` · ${x.trx_id}` : ""}{x.note ? ` — ${x.note}` : ""}</span><span className={`badge ${RSTAT[x.status]?.c ?? "b-gray"}`}>{RSTAT[x.status]?.l ?? x.status}</span></li>)}</ul>}
        </section>
      )}

      <form onSubmit={save} className="card grid gap-3 p-5 md:grid-cols-2">
        <div><label className="label">স্টোরের নাম</label><input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: রহিম মোবাইল জোন" /></div>
        <div><label className="label">ছোট পরিচিতি</label><input className="input" maxLength={255} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="অরিজিনাল ফোন, ১ বছর ওয়ারেন্টি…" /></div>
        <div className="md:col-span-2"><button className="btn btn-gold btn-sm" disabled={busy}>{busy ? "সেভ হচ্ছে…" : "সেভ করুন"}</button></div>
      </form>

      <section className="card p-5">
        <h3 className="mb-3 font-extrabold">📦 আমার পণ্যের অর্ডার <span className="muted text-xs font-normal">({orders.length.toLocaleString("bn-BD")}টি)</span></h3>
        <div className="mb-3 flex flex-wrap gap-2">{([["all", `সব (${orders.length.toLocaleString("bn-BD")})`], ["new", `🔔 নতুন (${newCount.toLocaleString("bn-BD")})`], ["landing", "🚀 ল্যান্ডিং"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setOf(k)} className={`chip ${of === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        {!shownOrders.length ? <p className="muted text-sm">{orders.length ? "এই তালিকায় কোনো অর্ডার নেই।" : "এখনো কোনো অর্ডার আসেনি। লিংকটি শেয়ার করুন!"}</p> : (
          <ul className="space-y-3">
            {shownOrders.map((o) => (
              <li key={o.order_no} className="rounded-xl border border-white/10 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>#{o.order_no}</b>{o.source === "landing" && <span className="badge b-violet ml-2">🚀 ল্যান্ডিং</span>}
                  <span className="flex items-center gap-2"><span className={`badge ${ORDER_STATUS[o.status]?.cls ?? "b-gray"}`}>{ORDER_STATUS[o.status]?.label ?? o.status}</span><span className="muted text-xs">{fdate(o.date)}</span></span>
                </div>
                <div className="mt-2 grid gap-1 rounded-lg bg-white/5 p-2.5">
                  <p>👤 <b>{o.buyer.name}</b></p>
                  <p>📞 <a className="text-[var(--gold)] underline" href={`tel:${o.buyer.phone}`}>{o.buyer.phone}</a></p>
                  <p className="break-words">📍 {o.buyer.address}</p>
                  {o.buyer.note && <p className="muted break-words">📝 {o.buyer.note}</p>}
                </div>
                <ul className="mt-2 space-y-0.5">
                  {o.items.map((i, k) => <li key={k} className="flex justify-between gap-2"><span className="min-w-0 break-words">{i.name}{i.size ? ` · ${i.size}` : ""}{i.color ? ` · ${i.color}` : ""} × {i.qty}</span><span>{tk(i.price * i.qty)}</span></li>)}
                </ul>
                <p className="mt-1 text-right font-bold">মোট {tk(o.total)}{o.source === "landing" && <span className="muted text-xs font-normal"> (ডেলিভারি সহ · ক্যাশ অন ডেলিভারি)</span>}</p>
                {(!!o.next?.length || o.can_remove) && <div className="mt-2 flex flex-wrap justify-end gap-2">{o.next?.map((n) => <button key={n} className={`btn btn-sm ${ACTION[n]?.cls ?? "btn-ghost"}`} onClick={() => setStatus(o.order_no, n)}>{ACTION[n]?.label ?? n}</button>)}{o.can_remove && <button className="btn btn-ghost btn-sm" onClick={() => removeOrder(o.order_no)}>🗑 মুছুন</button>}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
