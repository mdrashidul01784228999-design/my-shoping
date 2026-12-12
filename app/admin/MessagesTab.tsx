"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate, MESSAGE_TYPES } from "@/lib/format";

type Sent = { id: number; type: string; title: string; body: string; link: string | null; audience: "all" | "user"; target: { id: string; name: string } | null; reads: number; recipients: number; expires_at: string | null; created_at: string };

const TEMPLATES: { type: "offer" | "warning" | "info"; title: string; body: string }[] = [
  { type: "offer", title: "🎁 বিশেষ অফার!", body: "আজকের জন্য সব পণ্যে ক্যাশব্যাক বেশি। এখনই অর্ডার করুন!" },
  { type: "warning", title: "⚠️ সতর্কবার্তা", body: "একাধিক ফেক অ্যাকাউন্ট খুললে বা ভুয়া রেফার করলে অ্যাকাউন্ট ব্লক করা হবে।" },
  { type: "info", title: "ℹ️ জরুরি তথ্য", body: "" },
];

/** অ্যাডমিন: সব ইউজারকে বা একজনকে অফার / ওয়ার্নিং / তথ্য পাঠানো */
export default function MessagesTab() {
  const [list, setList] = useState<Sent[]>([]);
  const [f, setF] = useState({ audience: "all" as "all" | "user", user_id: "", type: "offer" as "offer" | "warning" | "info", title: "", body: "", link: "", expires: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [prods, setProds] = useState<{ id: string; name: string; price: number; brand?: { name: string } | null; category?: { name: string } | null }[]>([]);
  useEffect(() => { api("/admin/products", { silent: true }).then((r) => setProds((r.products ?? []).filter((p: { status?: string; is_active?: boolean }) => (p.status ?? "approved") === "approved" && p.is_active !== false))).catch(() => {}); }, []);
  /** পণ্য বেছে নিলে শিরোনাম, লেখা ও লিংক নিজে বসে যায় — ফোনের নোটিফিকেশনে ক্লিক করলে সরাসরি পণ্যের পেজ খোলে */
  const pickProduct = (slug: string) => {
    const p = prods.find((x) => x.id === slug); if (!p) return;
    setF((o) => ({ ...o, type: "offer", title: `🛍️ ${p.name}`, body: `${p.brand?.name ? p.brand.name + " · " : ""}মাত্র ৳${p.price} — এখনই দেখুন!`, link: `/products/${p.id}` }));
  };

  const load = useCallback(async () => { try { setList((await api("/admin/messages", { silent: true })).messages); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (f.audience === "all" && !window.confirm("এই মেসেজ সব ইউজারের কাছে যাবে। পাঠাবেন?")) return;
    setBusy(true);
    try {
      await post("/admin/messages", {
        audience: f.audience, user_id: f.audience === "user" ? f.user_id.trim().toUpperCase() : undefined, type: f.type, title: f.title.trim(), body: f.body.trim(),
        link: f.link.trim() || undefined, expires_at: f.expires ? new Date(f.expires).toISOString() : undefined,
      });
      toast.success("মেসেজ পাঠানো হয়েছে"); setF({ ...f, title: "", body: "", link: "", expires: "" }); await load();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">মেসেজ ও অফার পাঠান</h1>
      <p className="muted mt-1 text-sm">ইউজাররা হেডারের 🔔 আইকনে নতুন মেসেজের সংখ্যা দেখবে এবং অ্যাকাউন্ট → মেসেজ-এ পড়তে পারবে।</p>

      <form onSubmit={send} className="card mt-4 grid gap-4 p-5 md:grid-cols-2">
        <div>
          <label className="label">কাকে পাঠাবেন</label>
          <div className="flex gap-2">{([["all", "👥 সবাইকে"], ["user", "👤 একজনকে"]] as const).map(([k, l]) => <button type="button" key={k} onClick={() => setF({ ...f, audience: k })} className={`btn btn-sm flex-1 ${f.audience === k ? "btn-gold" : "btn-ghost"}`}>{l}</button>)}</div>
          {f.audience === "user" && <input className="input mt-2" placeholder="ইউজার আইডি, যেমন U10005" value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })} required maxLength={20} />}
        </div>
        <div>
          <label className="label">ধরন</label>
          <div className="flex gap-2">{Object.entries(MESSAGE_TYPES).map(([k, v]) => <button type="button" key={k} onClick={() => setF({ ...f, type: k as "offer" })} className={`btn btn-sm flex-1 ${f.type === k ? "btn-gold" : "btn-ghost"}`}>{v.icon} {v.label}</button>)}</div>
        </div>

        <div className="md:col-span-2">
          <label className="label">📲 কোনো পণ্য পুশ করুন <span className="muted font-normal">(ঐচ্ছিক — বেছে নিলে নিচের ঘর নিজে পূরণ হবে)</span></label>
          <select className="input" defaultValue="" onChange={(e) => pickProduct(e.target.value)} aria-label="পণ্য বেছে নিন">
            <option value="">— পণ্য বেছে নিন —</option>
            {prods.map((p) => <option key={p.id} value={p.id}>{p.name}{p.brand ? ` · ${p.brand.name}` : ""}</option>)}
          </select>
        </div>

        <div className="md:col-span-2">
          <p className="muted mb-1 text-xs">দ্রুত টেমপ্লেট:</p>
          <div className="flex flex-wrap gap-1.5">{TEMPLATES.map((t) => <button type="button" key={t.type} className="chip !py-1 text-xs" onClick={() => setF({ ...f, type: t.type, title: t.title, body: t.body })}>{MESSAGE_TYPES[t.type].icon} {MESSAGE_TYPES[t.type].label}</button>)}</div>
        </div>

        <div className="md:col-span-2"><label className="label">শিরোনাম</label><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} maxLength={120} /></div>
        <div className="md:col-span-2"><label className="label">মেসেজ</label><textarea className="input" rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required maxLength={2000} /></div>
        <div><label className="label">বাটনের লিংক <span className="muted font-normal">(ঐচ্ছিক)</span></label><input className="input" placeholder="/products?type=digital  বা  https://…" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} maxLength={500} /></div>
        <div><label className="label">মেয়াদ শেষ <span className="muted font-normal">(ঐচ্ছিক — অফারের জন্য)</span></label><input className="input" type="datetime-local" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></div>

        {err && <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)] md:col-span-2" role="alert">{err}</p>}
        <div className="md:col-span-2"><button className="btn btn-gold" disabled={busy}>{busy ? "পাঠানো হচ্ছে…" : "📨 মেসেজ পাঠান"}</button></div>
      </form>

      <h2 className="mt-8 font-bold">পাঠানো মেসেজ</h2>
      <div className="mt-3 space-y-3">
        {list.map((m) => {
          const t = MESSAGE_TYPES[m.type] ?? MESSAGE_TYPES.info;
          const expired = m.expires_at && new Date(m.expires_at) < new Date();
          return (
            <div key={m.id} className={`card p-4 ${expired ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${t.cls}`}>{t.icon} {t.label}</span>
                <span className="badge b-gray">{m.audience === "all" ? "👥 সবাই" : `👤 ${m.target?.name ?? "?"} (${m.target?.id})`}</span>
                {expired && <span className="badge b-gray">মেয়াদ শেষ</span>}
                <span className="muted text-xs">{fdate(m.created_at)}</span>
                <span className="ml-auto text-xs">পড়েছে <b>{bn(m.reads)}</b> / {bn(m.recipients)}</span>
                <button className="btn btn-danger btn-sm" onClick={async () => { if (!window.confirm("মেসেজটি মুছবেন? ইউজারদের কাছ থেকেও মুছে যাবে।")) return; try { await del(`/admin/messages/${m.id}`); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } }}>মুছুন</button>
              </div>
              <p className="mt-2 font-semibold">{m.title}</p>
              <p className="muted mt-1 whitespace-pre-line text-sm">{m.body}</p>
              {m.link && <p className="muted mt-1 text-xs">🔗 {m.link}</p>}
            </div>
          );
        })}
        {!list.length && <p className="muted text-sm">এখনও কোনো মেসেজ পাঠানো হয়নি।</p>}
      </div>
    </div>
  );
}
