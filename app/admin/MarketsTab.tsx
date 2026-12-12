"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, del, post, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn } from "@/lib/format";
import { MALL_THEMES, themeLabel } from "@/lib/mallThemes";

type Market = { id: string; name: string; subtitle: string | null; description: string | null; icon: string | null; theme: string; sort_order: number; is_active: boolean; is_default: boolean; shops_count: number };
type MShop = { id: string; name: string; subtitle: string | null; style: string; accent: string | null; is_active: boolean; market: string | null; products: number };
type Form = { name: string; subtitle: string; description: string; icon: string; theme: string; sort_order: string; is_active: boolean; is_default: boolean };

const EMPTY: Form = { name: "", subtitle: "", description: "", icon: "🏬", theme: "default", sort_order: "", is_active: true, is_default: false };
const ICONS = ["🏬", "🛍️", "🏪", "🏰", "🌆", "🎪", "🧸", "📱", "👗", "🍔", "💎", "🎁"];
const STYLES: [string, string][] = [["fashion", "👕 ফ্যাশন"], ["tech", "📱 টেক"], ["home", "🏠 হোম"], ["market", "🛒 বাজার"]];
const styleLabel = (s: string) => STYLES.find((x) => x[0] === s)?.[1] ?? s;

/**
 * অ্যাডমিন → 3D মার্কেট (real_shop):
 *  ১) নতুন মার্কেট বানান (নাম, আইকন, থিম, ডিফল্ট কি না)
 *  ২) মার্কেটে দোকান বসান / নতুন দোকান বানান / দোকান বন্ধ বা মুছুন
 *  ৩) "3D-তে দেখুন" চাপলে ওই মার্কেটটি ৩D মলে খোলে
 */
export default function MarketsTab() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [shops, setShops] = useState<MShop[]>([]);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Market | "new" | null>(null);
  const [f, setF] = useState<Form>(EMPTY);
  const [fErr, setFErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [manage, setManage] = useState<string | null>(null);   // কোন মার্কেটের দোকান ঠিক করছি
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [ns, setNs] = useState({ name: "", subtitle: "", style: "fashion", accent: "#7c3aed" });

  const load = useCallback(async () => {
    try { const r = await api("/admin/markets", { silent: true }); setMarkets(r.markets); setShops(r.shops); setErr(""); } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const nameOf = useMemo(() => Object.fromEntries(markets.map((m) => [m.id, m.name])), [markets]);
  const managing = markets.find((m) => m.id === manage) ?? null;
  const unassigned = shops.filter((s) => !s.market).length;

  const openForm = (m: Market | "new") => {
    setFErr(""); setEdit(m);
    setF(m === "new" ? EMPTY : { name: m.name, subtitle: m.subtitle ?? "", description: m.description ?? "", icon: m.icon ?? "🏬", theme: m.theme, sort_order: String(m.sort_order), is_active: m.is_active, is_default: m.is_default });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setFErr(""); setBusy(true);
    const body = { name: f.name.trim(), subtitle: f.subtitle.trim() || null, description: f.description.trim() || null, icon: f.icon.trim() || "🏬", theme: f.theme, sort_order: f.sort_order === "" ? undefined : Number(f.sort_order), is_active: f.is_active, is_default: f.is_default };
    try {
      if (edit === "new") await post("/markets", body); else if (edit) await put(`/markets/${edit.id}`, body);
      toast.success(edit === "new" ? "নতুন মার্কেট তৈরি হয়েছে" : "মার্কেট সেভ হয়েছে");
      setEdit(null); await load();
    } catch (x) { setFErr((x as Error).message); } finally { setBusy(false); }
  };

  const remove = async (m: Market) => {
    if (!window.confirm(`"${m.name}" মার্কেটটি মুছবেন?\nদোকানগুলো মুছবে না — ডিফল্ট মার্কেটে দেখাবে।`)) return;
    try { await del(`/markets/${m.id}`); toast.success("মার্কেট মুছে ফেলা হয়েছে"); if (manage === m.id) setManage(null); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };
  const makeDefault = async (m: Market) => { try { await put(`/markets/${m.id}`, { is_default: true }); toast.success(`${m.name} এখন ডিফল্ট মার্কেট`); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } };
  const toggleActive = async (m: Market) => { try { await put(`/markets/${m.id}`, { is_active: !m.is_active }); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } };

  const openManage = (m: Market) => { setManage(m.id); setSel(new Set(shops.filter((s) => s.market === m.id).map((s) => s.id))); setTimeout(() => document.getElementById("market-shops")?.scrollIntoView({ behavior: "smooth" }), 50); };
  const toggleSel = (id: string) => setSel((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const saveShops = async () => {
    if (!managing) return;
    setBusy(true);
    try { const r = await put<{ shops: number }>(`/markets/${managing.id}/shops`, { shops: Array.from(sel) }); toast.success(`${bn(r.shops)}টি দোকান "${managing.name}" মার্কেটে বসানো হয়েছে`); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  const addShop = async (e: React.FormEvent) => {
    e.preventDefault(); if (!managing) return; setBusy(true);
    try {
      await post("/shops", { name: ns.name.trim(), subtitle: ns.subtitle.trim() || undefined, style: ns.style, accent: ns.accent, market: managing.id });
      toast.success("নতুন দোকান তৈরি হয়েছে"); setNs({ ...ns, name: "", subtitle: "" });
      await load(); // নতুন দোকান এই মার্কেটে বসে গেছে — তালিকা আবার নেওয়ার পর টিক দেখাতে
      const r = await api("/admin/markets", { silent: true }); setSel(new Set((r.shops as MShop[]).filter((s) => s.market === managing.id).map((s) => s.id)));
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };
  const shopActive = async (s: MShop) => { try { await put(`/shops/${s.id}`, { is_active: !s.is_active }); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } };
  const shopDelete = async (s: MShop) => {
    if (!window.confirm(`"${s.name}" দোকান মুছবেন?\n⚠️ এই দোকানের ${s.products}টি পণ্যও স্থায়ীভাবে মুছে যাবে।`)) return;
    try { await del(`/shops/${s.id}`); toast.success("দোকান মুছে ফেলা হয়েছে"); setSel((p) => { const n = new Set(p); n.delete(s.id); return n; }); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">3D মার্কেট <span className="muted text-sm font-normal">(real_shop)</span></h1>
        <div className="flex gap-2">
          <Link href="/real_shop" target="_blank" className="btn btn-ghost btn-sm">✦ 3D মল খুলুন ↗</Link>
          <button className="btn btn-gold btn-sm" onClick={() => openForm("new")}>➕ নতুন মার্কেট</button>
        </div>
      </div>
      <p className="muted mt-1 max-w-3xl text-sm">প্রতিটি মার্কেট ৩D মলে আলাদা জায়গা — নিজস্ব নাম, থিম ও দোকান নিয়ে। দর্শক 3D মলের ⚙️ সেটিংস থেকে মার্কেট বদলাতে পারে, আর <code>/real_shop?market=নাম</code> লিংক সরাসরি শেয়ার করা যায়। কোনো মার্কেটে না বসানো দোকান ({bn(unassigned)}টি) <b>ডিফল্ট মার্কেটে</b> দেখায়।</p>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      {edit && (
        <form onSubmit={save} className="card mt-4 grid gap-4 p-5 md:grid-cols-2">
          <div className="flex items-center justify-between md:col-span-2">
            <h2 className="text-lg font-bold">{edit === "new" ? "➕ নতুন 3D মার্কেট" : <>✏️ <span className="gold-text">{edit.name}</span> সম্পাদনা</>}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>✕ বন্ধ</button>
          </div>
          <div><label className="label">মার্কেটের নাম</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={80} placeholder="যেমন: ফ্যাশন প্লাজা" /></div>
          <div><label className="label">ছোট বর্ণনা <span className="muted font-normal">(ঐচ্ছিক)</span></label><input className="input" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} maxLength={160} placeholder="যেমন: জামা-কাপড় ও জুতার বাজার" /></div>
          <div className="md:col-span-2"><label className="label">বিস্তারিত <span className="muted font-normal">(ঐচ্ছিক)</span></label><textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1000} /></div>

          <div>
            <label className="label">আইকন</label>
            <div className="flex flex-wrap items-center gap-1.5">
              {ICONS.map((i) => <button type="button" key={i} onClick={() => setF({ ...f, icon: i })} aria-pressed={f.icon === i} className={`chip !py-1 text-lg ${f.icon === i ? "chip-on" : ""}`}>{i}</button>)}
              <input className="input !w-20 text-center" value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} maxLength={8} aria-label="নিজের ইমোজি" />
            </div>
          </div>
          <div>
            <label className="label">ক্রম (ছোট সংখ্যা আগে) <span className="muted font-normal">(ঐচ্ছিক)</span></label>
            <input className="input" type="number" min={0} max={9999} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} placeholder="অটো" />
          </div>

          <div className="md:col-span-2">
            <label className="label">🎨 3D থিম <span className="muted font-normal">— এই মার্কেটে ঢুকলে মলের আকাশ, মাটি ও গাছের রং এটা হবে</span></label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {MALL_THEMES.map(([id, ic, nm]) => (
                <button type="button" key={id} onClick={() => setF({ ...f, theme: id })} aria-pressed={f.theme === id}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${f.theme === id ? "border-[var(--gold)] bg-[var(--gold)]/10 font-bold" : "border-white/10 hover:border-white/30"}`}>
                  <span className="text-xl">{ic}</span><span className="truncate">{nm}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> চালু (দর্শকদের দেখাবে)</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_default} onChange={(e) => setF({ ...f, is_default: e.target.checked })} /> ⭐ ডিফল্ট মার্কেট (3D মল খুললে প্রথমে এটা)</label>

          {fErr && <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)] md:col-span-2" role="alert">{fErr}</p>}
          <div className="flex gap-2 md:col-span-2"><button className="btn btn-gold" disabled={busy}>{busy ? "সেভ হচ্ছে…" : edit === "new" ? "মার্কেট তৈরি করুন" : "পরিবর্তন সেভ করুন"}</button><button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>বাতিল</button></div>
        </form>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {markets.map((m) => (
          <div key={m.id} className={`card p-4 ${manage === m.id ? "ring-1 ring-[var(--gold)]/60" : ""} ${m.is_active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/5 text-2xl">{m.icon ?? "🏬"}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{m.name}</p>
                <p className="muted truncate text-xs">{m.subtitle || "—"}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  {m.is_default && <span className="badge b-amber">⭐ ডিফল্ট</span>}
                  <span className={`badge ${m.is_active ? "b-green" : "b-gray"}`}>{m.is_active ? "চালু" : "বন্ধ"}</span>
                  <span className="badge b-violet">{themeLabel(m.theme)}</span>
                  <span className="badge b-blue">🏪 {bn(m.shops_count)}টি দোকান</span>
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-sm" onClick={() => openManage(m)}>🏪 দোকান</button>
              <Link href={`/real_shop?market=${m.id}`} target="_blank" className="btn btn-sm">✦ 3D-তে দেখুন ↗</Link>
              <button className="btn btn-ghost btn-sm" onClick={() => openForm(m)}>✏️ সম্পাদনা</button>
              {!m.is_default && <button className="btn btn-ghost btn-sm" onClick={() => makeDefault(m)}>⭐ ডিফল্ট করুন</button>}
              {!m.is_default && <button className="btn btn-ghost btn-sm" onClick={() => toggleActive(m)}>{m.is_active ? "বন্ধ করুন" : "চালু করুন"}</button>}
              {!m.is_default && <button className="btn btn-danger btn-sm" onClick={() => remove(m)}>মুছুন</button>}
            </div>
          </div>
        ))}
        {!markets.length && !err && <div className="card p-8 text-center md:col-span-2 xl:col-span-3"><p className="text-3xl">🏬</p><p className="muted mt-2">এখনও কোনো মার্কেট নেই। &quot;নতুন মার্কেট&quot; চাপুন।</p></div>}
      </div>

      {managing && (
        <section id="market-shops" className="card mt-6 p-5" aria-label="মার্কেটের দোকান">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">🏪 {managing.icon} <span className="gold-text">{managing.name}</span> এর দোকান</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => setManage(null)}>✕ বন্ধ</button>
          </div>
          <p className="muted mt-1 text-sm">যে দোকানগুলো এই মার্কেটে দেখাতে চান সেগুলোতে টিক দিন, তারপর &quot;সেভ করুন&quot;। একটি দোকান একসাথে একটি মার্কেটেই থাকে।</p>

          <div className="table-wrap mt-3">
            <table className="tbl"><thead><tr><th /><th>দোকান</th><th>ধরন</th><th>পণ্য</th><th>এখন কোথায়</th><th>অবস্থা</th><th /></tr></thead><tbody>
              {shops.map((s) => (
                <tr key={s.id} className={s.is_active ? "" : "opacity-60"}>
                  <td><input type="checkbox" checked={sel.has(s.id)} onChange={() => toggleSel(s.id)} aria-label={`${s.name} এই মার্কেটে`} /></td>
                  <td><span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: s.accent ?? "#7c3aed" }} /><b>{s.name}</b><div className="muted text-xs">{s.subtitle}</div></td>
                  <td>{styleLabel(s.style)}</td><td>{bn(s.products)}</td>
                  <td className="text-xs">{s.market ? <span className="badge b-violet">{nameOf[s.market] ?? s.market}</span> : <span className="muted">ডিফল্ট মার্কেটে</span>}</td>
                  <td><span className={`badge ${s.is_active ? "b-green" : "b-gray"}`}>{s.is_active ? "চালু" : "বন্ধ"}</span></td>
                  <td className="whitespace-nowrap"><button className="btn btn-ghost btn-sm" onClick={() => shopActive(s)}>{s.is_active ? "বন্ধ" : "চালু"}</button> <button className="btn btn-danger btn-sm" onClick={() => shopDelete(s)}>মুছুন</button></td>
                </tr>
              ))}
            </tbody></table>
            {!shops.length && <p className="muted p-3 text-sm">এখনও কোনো দোকান নেই — নিচে নতুন দোকান বানান।</p>}
          </div>
          <button className="btn btn-gold mt-3" disabled={busy} onClick={saveShops}>{busy ? "সেভ হচ্ছে…" : `✓ সেভ করুন (${bn(sel.size)}টি দোকান)`}</button>

          <form onSubmit={addShop} className="mt-6 grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-4">
            <h3 className="font-bold sm:col-span-4">➕ এই মার্কেটে নতুন দোকান বানান</h3>
            <div className="sm:col-span-2"><label className="label">দোকানের নাম</label><input className="input" value={ns.name} onChange={(e) => setNs({ ...ns, name: e.target.value })} required minLength={2} maxLength={120} placeholder="যেমন: NOVA FASHION" /></div>
            <div className="sm:col-span-2"><label className="label">ছোট বর্ণনা</label><input className="input" value={ns.subtitle} onChange={(e) => setNs({ ...ns, subtitle: e.target.value })} maxLength={160} /></div>
            <div><label className="label">ধরন (3D ডিজাইন)</label><select className="input" value={ns.style} onChange={(e) => setNs({ ...ns, style: e.target.value })}>{STYLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div><label className="label">দোকানের রং</label><input className="input !h-11 !p-1" type="color" value={ns.accent} onChange={(e) => setNs({ ...ns, accent: e.target.value })} /></div>
            <div className="flex items-end"><button className="btn" disabled={busy}>দোকান তৈরি করুন</button></div>
          </form>
        </section>
      )}
    </div>
  );
}
