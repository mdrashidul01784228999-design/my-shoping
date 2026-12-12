"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del, post, put, uploadImage } from "@/lib/client";
import { toast } from "@/lib/toast";
import { fixUrl } from "@/lib/product";

type Slide = { id: number; title?: string | null; subtitle?: string | null; image: string; link?: string | null; sort: number; active: boolean };

/** অ্যাডমিন: হোম পেজের স্লাইডার — ছবি যোগ/বদল/মোছা, ক্রম, লিংক ও চালু-বন্ধ */
export default function SlidersTab() {
  const [list, setList] = useState<Slide[]>([]);
  const [image, setImage] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try { setList((await api<{ sliders: Slide[] }>("/admin/sliders")).sliders); } catch (e) { setMsg((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return; setBusy(true); setMsg("");
    try { await fn(); toast.success(ok); await load(); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); }
  };

  const pick = async (f?: File | null) => {
    if (!f) return;
    setBusy(true); setMsg("");
    try { setImage(await uploadImage(f)); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); }
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!image) { setMsg("❌ আগে একটি ছবি বেছে নিন"); return; }
    run(async () => {
      await post("/sliders", { image, title: title.trim() || null, subtitle: subtitle.trim() || null, link: link.trim() || null });
      setImage(""); setTitle(""); setSubtitle(""); setLink("");
    }, "স্লাইডার যোগ হয়েছে");
  };
  const changeImage = async (s: Slide, f?: File | null) => {
    if (!f) return;
    run(async () => { await put(`/sliders/${s.id}`, { image: await uploadImage(f) }); }, "ছবি বদলানো হয়েছে");
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= list.length) return;
    const next = list.slice(); [next[i], next[j]] = [next[j], next[i]];
    run(async () => { for (let k = 0; k < next.length; k++) if (next[k].sort !== (k + 1) * 10) await put(`/sliders/${next[k].id}`, { sort_order: (k + 1) * 10 }); }, "ক্রম বদলানো হয়েছে");
  };
  const saveText = (s: Slide, patch: Partial<Pick<Slide, "title" | "subtitle" | "link">>) => run(() => put(`/sliders/${s.id}`, patch), "সেভ হয়েছে");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">🖼️ হোম স্লাইডার</h1>
        <p className="muted mt-1 text-sm">হোম পেজের বড় স্লাইডারে যে ছবিগুলো ঘুরবে। কোনো ছবি না থাকলে সাইটে একটি সুন্দর ডিফল্ট ব্যানার দেখায়।</p>
        <p className="muted mt-1 text-xs">💡 সেরা ফল: ছবির মাপ <b>১২০০×৫০০ px</b> (চওড়া ব্যানার, JPG/PNG/WebP, সর্বোচ্চ ৪ MB)। মোবাইলে দুই পাশ একটু কাটা যেতে পারে — তাই লেখা মাঝখানে রাখুন।</p>
        {msg && <p role="alert" className="mt-2 text-sm text-[var(--red)]">{msg}</p>}
      </div>

      <form onSubmit={add} className="card grid gap-3 p-4 md:grid-cols-[220px_1fr]">
        <div>
          <label className="label" htmlFor="sl-file">নতুন ছবি</label>
          <div className="relative aspect-[12/5] overflow-hidden rounded-xl border border-dashed border-[var(--line)] bg-black/10">
            {image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fixUrl(image)} alt="প্রিভিউ" className="h-full w-full object-cover" /> : <span className="muted absolute inset-0 grid place-items-center text-xs">ছবি বাছুন</span>}
          </div>
          <input id="sl-file" type="file" accept="image/jpeg,image/png,image/webp" className="input mt-2 !py-1.5 text-xs" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="sl-t">শিরোনাম (ঐচ্ছিক)</label><input id="sl-t" className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="যেমন: ঈদ অফার" /></div>
          <div><label className="label" htmlFor="sl-s">ছোট লেখা (ঐচ্ছিক)</label><input id="sl-s" className="input" value={subtitle} maxLength={200} onChange={(e) => setSubtitle(e.target.value)} placeholder="যেমন: সব পণ্যে ১০% ছাড়" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="sl-l">ক্লিক করলে কোথায় যাবে (ঐচ্ছিক)</label><input id="sl-l" className="input" value={link} maxLength={500} onChange={(e) => setLink(e.target.value)} placeholder="/products?deals=1  অথবা  https://…" /></div>
          <div className="sm:col-span-2"><button className="btn btn-gold" disabled={busy || !image}>{busy ? "অপেক্ষা করুন…" : "➕ স্লাইডারে যোগ করুন"}</button></div>
        </div>
      </form>

      <section aria-label="স্লাইডার তালিকা">
        <h2 className="mb-3 text-lg font-bold">বর্তমান স্লাইডার ({list.length.toLocaleString("bn-BD")}টি)</h2>
        {list.length === 0 ? <p className="muted text-sm">এখনও কোনো স্লাইডার ছবি নেই — ডিফল্ট ব্যানার দেখানো হচ্ছে।</p> : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {list.map((s, i) => (
              <li key={s.id} className={`card overflow-hidden ${s.active ? "" : "opacity-60"}`}>
                <div className="relative aspect-[12/5] bg-black/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fixUrl(s.image)} alt={s.title || `স্লাইড ${i + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white">#{i + 1}</span>
                </div>
                <div className="grid gap-2 p-3">
                  <input className="input !py-1.5 text-sm" defaultValue={s.title ?? ""} maxLength={120} placeholder="শিরোনাম" aria-label="শিরোনাম" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.title ?? "")) saveText(s, { title: v || null }); }} />
                  <input className="input !py-1.5 text-sm" defaultValue={s.subtitle ?? ""} maxLength={200} placeholder="ছোট লেখা" aria-label="ছোট লেখা" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.subtitle ?? "")) saveText(s, { subtitle: v || null }); }} />
                  <input className="input !py-1.5 text-sm" defaultValue={s.link ?? ""} maxLength={500} placeholder="লিংক (/products অথবা https://…)" aria-label="লিংক" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.link ?? "")) saveText(s, { link: v || null }); }} />
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="আগে নিন">▲</button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy || i === list.length - 1} onClick={() => move(i, 1)} aria-label="পরে নিন">▼</button>
                    <button type="button" className={`btn btn-sm ${s.active ? "btn-gold" : "btn-ghost"}`} disabled={busy} onClick={() => run(() => put(`/sliders/${s.id}`, { is_active: !s.active }), s.active ? "স্লাইডার বন্ধ করা হলো" : "স্লাইডার চালু হলো")}>{s.active ? "✓ চালু" : "👁️ চালু করুন"}</button>
                    <label className="btn btn-ghost btn-sm cursor-pointer">🖼️ ছবি বদলান<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy} onChange={(e) => { changeImage(s, e.target.files?.[0]); e.target.value = ""; }} /></label>
                    <button type="button" className="btn btn-danger btn-sm ml-auto" disabled={busy} onClick={() => { if (confirm("এই স্লাইডার ছবিটি মুছে ফেলবেন?")) run(() => del(`/sliders/${s.id}`), "মুছে ফেলা হয়েছে"); }}>🗑️ মুছুন</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
