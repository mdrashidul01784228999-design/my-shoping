"use client";

import { useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandGrid";
import { api, del, post, put, uploadImage } from "@/lib/client";
import { toast } from "@/lib/toast";
import type { Brand, Category } from "@/lib/product";

/** ব্র্যান্ড ম্যানেজমেন্ট: নাম, লোগো (আপলোড/লিংক), রং ও কোন ক্যাটাগরিতে দেখাবে */
export default function BrandsTab() {
  const [list, setList] = useState<Brand[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [logo, setLogo] = useState("");
  const [color, setColor] = useState("#334155");
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    api("/brands").then((r) => setList(r.brands)).catch((e) => setMsg(e.message));
    api("/categories").then((r) => setCats(r.categories)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const pickFile = async (f?: File | null) => {
    if (!f) return;
    setBusy(true);
    try { setLogo(await uploadImage(f)); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    try { await post("/brands", { name, logo: logo || null, color, categories: sel }); setName(""); setLogo(""); setSel([]); load(); toast.success("ব্র্যান্ড যোগ হয়েছে"); }
    catch (x) { setMsg("❌ " + (x as Error).message); } finally { setBusy(false); }
  };
  const changeLogo = async (b: Brand, f?: File | null) => {
    if (!f) return;
    try { await put(`/brands/${b.id}`, { logo: await uploadImage(f) }); load(); toast.success(`${b.name} এর লোগো বদলেছে`); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">ব্র্যান্ড</h1>
      <p className="muted mt-1 text-sm">মোবাইল/কম্পিউটার/কসমেটিক্সে ক্লিক করলে এই ব্র্যান্ডগুলো নাম ও লোগোসহ দেখায়। লোগো না দিলে রঙিন মনোগ্রাম দেখায়।</p>
      <form onSubmit={add} className="card mt-4 grid gap-3 p-4 md:grid-cols-2">
        <div><label className="label">ব্র্যান্ডের নাম</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="যেমন: Samsung" /></div>
        <div className="flex items-end gap-3">
          <div className="flex-1"><label className="label">লোগো (ছবি আপলোড)</label><input className="input" type="file" accept="image/*" onChange={(e) => pickFile(e.target.files?.[0])} /></div>
          <div><label className="label">রং</label><input className="input !h-11 !w-14 !p-1" type="color" value={color} onChange={(e) => setColor(e.target.value)} /></div>
          <BrandMark b={{ name: name || "?", logo, color }} size={44} />
        </div>
        <div className="md:col-span-2">
          <label className="label">কোন ক্যাটাগরিতে দেখাবে</label>
          <div className="flex flex-wrap gap-2">{cats.map((c) => <button type="button" key={c.id} onClick={() => toggle(c.id)} className={`chip ${sel.includes(c.id) ? "chip-on" : ""}`}>{c.icon} {c.name}</button>)}</div>
        </div>
        <div className="md:col-span-2"><button className="btn btn-gold" disabled={busy}>{busy ? "অপেক্ষা করুন…" : "➕ ব্র্যান্ড যোগ করুন"}</button></div>
      </form>
      {msg && <p className="mt-3 text-sm text-[var(--red)]">{msg}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((b) => (
          <div key={b.id} className="card flex items-center gap-3 p-3">
            <BrandMark b={b} size={48} />
            <div className="min-w-0 flex-1"><b className="block truncate">{b.name}</b><p className="muted truncate text-xs">{b.count ?? 0}টি পণ্য · {(b.categories ?? []).join(", ") || "সব জায়গায়"}</p></div>
            <label className="btn btn-ghost btn-sm cursor-pointer" title="লোগো বদলান">🖼️<input type="file" accept="image/*" hidden onChange={(e) => { changeLogo(b, e.target.files?.[0]); e.target.value = ""; }} /></label>
            <button className="btn btn-danger btn-sm" aria-label={`${b.name} মুছুন`} onClick={async () => { if (confirm(`"${b.name}" মুছবেন? (পণ্য মুছবে না)`)) { try { await del(`/brands/${b.id}`); load(); } catch { /* টোস্ট */ } } }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
