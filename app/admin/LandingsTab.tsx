"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { fallbackImg, fixUrl } from "@/lib/product";
import { tk } from "@/lib/format";
import { toast } from "@/lib/toast";

type Row = {
  id: number; product: string; status: "pending" | "approved" | "rejected" | "disabled"; reject_reason?: string | null;
  headline?: string | null; subheadline?: string | null; cta_text?: string | null; whatsapp?: string | null; color?: string | null; features: string[];
  views: number; orders: number; created_at: string; live?: boolean;
  product_info: { id: string; name: string; price: number; image?: string | null; status?: string; is_active: boolean } | null;
  owner: { id: string; name: string; phone?: string | null } | null;
};
const ST: Record<string, { label: string; cls: string }> = {
  pending: { label: "⏳ অপেক্ষমাণ", cls: "b-amber" }, approved: { label: "✅ চালু", cls: "b-green" }, rejected: { label: "❌ বাতিল", cls: "b-red" }, disabled: { label: "🚫 বন্ধ", cls: "b-gray" },
};
const FILTERS = [["all", "সব"], ["pending", "অপেক্ষমাণ"], ["approved", "চালু"], ["rejected", "বাতিল"], ["disabled", "বন্ধ"]] as const;

type Ren = { id: number; months: number; amount: number; method: string; trx_id?: string | null; sender?: string | null; status: "pending" | "approved" | "rejected"; note?: string | null; created_at: string; user: { id: string; name: string; phone?: string | null } | null };

/** ইউজারের স্টোর/ল্যান্ডিং মেয়াদের পেমেন্ট রিকোয়েস্ট (bKash/Nagad/Rocket) — যাচাই করে অনুমোদন দিলে মেয়াদ বাড়ে */
function Renewals() {
  const [list, setList] = useState<Ren[]>([]);
  const [busy, setBusy] = useState(0);
  const load = useCallback(() => { api("/admin/store-renewals", { silent: true }).then((r) => setList(r.renewals ?? [])).catch(() => {}); }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  const decide = async (x: Ren, status: "approved" | "rejected") => {
    let note: string | undefined;
    if (status === "rejected") { const v = prompt("বাতিলের কারণ (ইউজার দেখবে):", "TrxID মেলেনি"); if (v === null) return; note = v.trim() || undefined; }
    else if (!confirm(`${x.user?.name ?? ""} — ${x.months} মাস (৳${x.amount}) এর পেমেন্ট পেয়েছেন? অনুমোদনে মেয়াদ বাড়বে।`)) return;
    setBusy(x.id);
    try { await put(`/admin/store-renewals/${x.id}`, { status, note }); toast.success(status === "approved" ? "মেয়াদ বাড়ানো হয়েছে" : "বাতিল করা হয়েছে"); load(); } catch { /* টোস্ট */ } finally { setBusy(0); }
  };
  const open = list.filter((x) => x.status === "pending");
  if (!list.length) return null;
  return (
    <section className="card mt-4 p-4">
      <h2 className="font-extrabold">💳 মেয়াদের পেমেন্ট রিকোয়েস্ট <span className="muted text-xs font-normal">({open.length.toLocaleString("bn-BD")}টি অপেক্ষমাণ)</span></h2>
      <ul className="mt-2 space-y-2 text-sm">
        {list.slice(0, 20).map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-2.5">
            <span className="min-w-0"><b>{x.user?.name ?? "?"}</b> ({x.user?.id}) {x.user?.phone} · {x.months.toLocaleString("bn-BD")} মাস · {tk(x.amount)} · {x.method}{x.trx_id ? ` · TrxID ${x.trx_id}` : ""}{x.sender ? ` · ${x.sender}` : ""}{x.status !== "pending" && <span className={`badge ml-2 ${x.status === "approved" ? "b-green" : "b-red"}`}>{x.status === "approved" ? "অনুমোদিত" : "বাতিল"}</span>}</span>
            {x.status === "pending" && <span className="flex gap-2"><button disabled={busy === x.id} className="btn btn-gold btn-sm" onClick={() => decide(x, "approved")}>✅ পেয়েছি, মেয়াদ বাড়ান</button><button disabled={busy === x.id} className="btn btn-danger btn-sm" onClick={() => decide(x, "rejected")}>❌ বাতিল</button></span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** ইউজারদের ল্যান্ডিং পেজ রিকোয়েস্ট: অ্যাকসেপ্ট / রিজেক্ট / বন্ধ */
export default function LandingsTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(0);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    api("/admin/landings", { silent: true })
      .then((r) => { setRows(Array.isArray(r?.landings) ? r.landings.map((x: Row) => ({ ...x, features: Array.isArray(x.features) ? x.features : [] })) : []); setMsg(""); setLoaded(true); })
      .catch((e) => { setMsg(e.message || "তালিকা আনা যায়নি"); setLoaded(true); });
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const decide = async (r: Row, status: Row["status"]) => {
    let reason: string | undefined;
    if (status === "rejected" || status === "disabled") {
      const v = prompt(status === "rejected" ? "বাতিলের কারণ (ইউজার দেখবে):" : "বন্ধ করার কারণ (ঐচ্ছিক):", "");
      if (v === null) return;
      reason = v.trim() || undefined;
    }
    setBusy(r.id);
    try { await put(`/admin/landings/${r.id}`, { status, reject_reason: reason }); toast.success(status === "approved" ? "অ্যাকসেপ্ট করা হয়েছে — লিংক চালু" : "আপডেট হয়েছে"); load(); } catch { /* টোস্ট */ } finally { setBusy(0); }
  };

  const shown = rows.filter((r) => filter === "all" || r.status === filter);
  const count = (k: string) => (k === "all" ? rows.length : rows.filter((r) => r.status === k).length);

  return (
    <div>
      <h1 className="text-2xl font-extrabold">🚀 ল্যান্ডিং পেজ রিকোয়েস্ট</h1>
      <p className="muted mt-1 text-sm">ইউজার নিজের পণ্যের জন্য ল্যান্ডিং পেজ চাইলে এখানে আসে। অ্যাকসেপ্ট করলে <code>/lp/পণ্য-লিংক</code> চালু হয় এবং অর্ডার ইউজারের কাছে যায়।</p>
      <Renewals />
      <div className="mt-4 flex flex-wrap gap-2">{FILTERS.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-on" : ""}`}>{l} ({count(k).toLocaleString("bn-BD")})</button>)}</div>
      {msg && <p className="mt-3 text-sm text-[var(--red)]">⚠️ {msg} <button type="button" className="btn btn-ghost btn-sm ml-2" onClick={load}>🔄 আবার চেষ্টা</button></p>}
      <div className="mt-4 space-y-3">
        {shown.length ? shown.map((r) => (
          <div key={r.id} className="card p-4" style={{ borderLeft: `4px solid ${r.color || "#8b5cf6"}` }}>
            <div className="flex flex-wrap items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fixUrl(r.product_info?.image) || fallbackImg({ name: "ছবি নেই", color: "#334155" })} alt="" className="h-16 w-20 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{r.product_info?.name ?? r.product} <span className={`badge ml-1 ${(ST[r.status] ?? ST.pending).cls}`}>{(ST[r.status] ?? ST.pending).label}</span></p>
                <p className="muted text-xs">{r.product_info ? tk(r.product_info.price) : ""} · 👤 {r.owner ? `${r.owner.name} (${r.owner.id}) ${r.owner.phone ?? ""}` : "অ্যাডমিন"} · 👁️ {r.views} · 🛒 {r.orders}</p>
                {r.headline && <p className="mt-1 text-sm font-semibold">“{r.headline}”</p>}
                {r.subheadline && <p className="muted text-sm">{r.subheadline}</p>}
                {r.features.length > 0 && <ul className="mt-1 list-inside list-disc text-xs">{r.features.map((f, i) => <li key={i}>{f}</li>)}</ul>}
                {r.reject_reason && <p className="mt-1 text-xs text-[var(--red)]">কারণ: {r.reject_reason}</p>}
                {r.status === "approved" && r.live === false && <p className="mt-1 text-xs text-amber-300">⚠️ চালু করা আছে, কিন্তু পাবলিকে দেখাচ্ছে না — পণ্য অনুমোদিত/চালু নয় বা ইউজার ব্লক</p>}
                {r.product_info && !r.product_info.is_active && <p className="mt-1 text-xs text-amber-300">⚠️ পণ্যটি লুকানো — ল্যান্ডিং পেজ দেখাবে না</p>}
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                {r.status !== "approved" && <button disabled={busy === r.id} className="btn btn-gold btn-sm" onClick={() => decide(r, "approved")}>✅ অ্যাকসেপ্ট</button>}
                {r.status === "pending" && <button disabled={busy === r.id} className="btn btn-danger btn-sm" onClick={() => decide(r, "rejected")}>❌ রিজেক্ট</button>}
                {r.status === "approved" && <><Link href={`/lp/${r.product}`} target="_blank" className="btn btn-ghost btn-sm">👁️ দেখুন</Link><button disabled={busy === r.id} className="btn btn-danger btn-sm" onClick={() => decide(r, "disabled")}>🚫 বন্ধ করুন</button></>}
              </div>
            </div>
          </div>
        )) : <p className="muted text-sm">{!loaded ? "⏳ লোড হচ্ছে…" : msg ? "" : rows.length && filter !== "all" ? <>এই তালিকায় কিছু নেই — <button type="button" className="underline" onClick={() => setFilter("all")}>সব দেখুন ({rows.length.toLocaleString("bn-BD")})</button></> : "এখনো কোনো ল্যান্ডিং পেজ রিকোয়েস্ট আসেনি।"}</p>}
      </div>
    </div>
  );
}
