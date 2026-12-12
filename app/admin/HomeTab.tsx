"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { taka, type Category, type Product } from "@/lib/product";

type AP = Product & { status?: string; is_active?: boolean };

/** অ্যাডমিন: হোম পেজ নিয়ন্ত্রণ — কোন ক্যাটাগরি কোন ক্রমে দেখাবে + কোন পণ্য "বাছাই করা পণ্য" সেকশনে থাকবে */
export default function HomeTab() {
  const [cats, setCats] = useState<Category[]>([]);
  const [prods, setProds] = useState<AP[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([api("/categories"), api("/admin/products")]);
      setCats((c.categories as Category[]).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name)));
      setProds(p.products as AP[]);
    } catch (e) { setMsg((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return; setBusy(true); setMsg("");
    try { await fn(); toast.success(ok); await load(); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(false); }
  };

  const toggleCat = (c: Category) => run(() => put(`/categories/${c.id}`, { show_home: c.show_home === false }), c.show_home === false ? "হোম পেজে দেখানো হবে" : "হোম পেজ থেকে লুকানো হলো");
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= cats.length) return;
    const next = cats.slice(); [next[i], next[j]] = [next[j], next[i]];
    return run(async () => { for (let k = 0; k < next.length; k++) if ((next[k].sort ?? -1) !== (k + 1) * 10) await put(`/categories/${next[k].id}`, { sort_order: (k + 1) * 10 }); }, "ক্রম বদলানো হয়েছে");
  };

  const live = useMemo(() => prods.filter((p) => p.status === "approved" && p.is_active !== false), [prods]);
  const featured = useMemo(() => live.filter((p) => p.home_featured).sort((a, b) => (a.home_order ?? 0) - (b.home_order ?? 0)), [live]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return live.filter((p) => !p.home_featured && (!s || p.name.toLowerCase().includes(s) || (p.category?.name ?? "").toLowerCase().includes(s))).slice(0, 24);
  }, [live, q]);

  const feature = (p: AP) => run(() => put(`/admin/products/${p.id}`, { home_featured: true, home_order: (featured.length + 1) * 10 }), "হোম পেজে যোগ হয়েছে");
  const unfeature = (p: AP) => run(() => put(`/admin/products/${p.id}`, { home_featured: false, home_order: 0 }), "হোম পেজ থেকে সরানো হয়েছে");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold">🏠 হোম পেজ ম্যানেজ</h1>
        <p className="muted mt-1 text-sm">ক্রেতা প্রথমে ক্যাটাগরি বাছবে → পরের পেজে ব্র্যান্ড/কোম্পানি → তারপর পণ্য। হোমে কী কী দেখাবে এখান থেকে ঠিক করুন।</p>
        {msg && <p role="alert" className="mt-2 text-sm text-[var(--red)]">{msg}</p>}
      </div>

      <section aria-label="হোমের ক্যাটাগরি">
        <h2 className="mb-3 text-lg font-bold">১) ক্যাটাগরি — দেখানো/লুকানো ও ক্রম</h2>
        <ul className="grid gap-2 md:grid-cols-2">
          {cats.map((c, i) => (
            <li key={c.id} className={`card flex items-center gap-2 p-3 ${c.show_home === false ? "opacity-60" : ""}`}>
              <span className="text-2xl" aria-hidden>{c.icon}</span>
              <div className="min-w-0 flex-1"><b className="block truncate">{c.name}</b><span className="muted text-xs">{c.count ?? 0}টি পণ্য{(c.count ?? 0) === 0 ? " · খালি থাকলে হোমে আসে না" : ""}</span></div>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`${c.name} উপরে নিন`}>▲</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy || i === cats.length - 1} onClick={() => move(i, 1)} aria-label={`${c.name} নিচে নিন`}>▼</button>
              <button type="button" className={`btn btn-sm ${c.show_home === false ? "btn-ghost" : "btn-gold"}`} disabled={busy} onClick={() => toggleCat(c)}>{c.show_home === false ? "👁️ দেখান" : "✓ দেখানো হচ্ছে"}</button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="বাছাই করা পণ্য">
        <h2 className="mb-1 text-lg font-bold">২) ⭐ হোমের “বাছাই করা পণ্য” ({featured.length.toLocaleString("bn-BD")}টি)</h2>
        <p className="muted mb-3 text-xs">কিছু না বাছলে হোমে নতুন পণ্য দেখাবে। সর্বোচ্চ ৮টি দেখায় (বড় পিসি স্ক্রিনে প্রথম ৬টি); ক্রম নম্বর যত কম, তত আগে।</p>
        {featured.length === 0 ? <p className="muted text-sm">এখনও কোনো পণ্য বাছা হয়নি।</p> : (
          <ul className="grid gap-2 md:grid-cols-2">
            {featured.map((p) => (
              <li key={p.id} className="card flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="muted text-xs">{taka(p.price)} · {p.category?.name ?? "—"}</span></div>
                <label className="text-xs">ক্রম <input type="number" min={0} className="input !w-16 !py-1 text-center" defaultValue={p.home_order ?? 0} onBlur={(e) => { const v = Math.max(0, Number(e.target.value) || 0); if (v !== (p.home_order ?? 0)) run(() => put(`/admin/products/${p.id}`, { home_order: v }), "ক্রম সেভ হয়েছে"); }} /></label>
                <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => unfeature(p)}>সরান</button>
              </li>
            ))}
          </ul>
        )}

        <div className="card mt-4 p-4">
          <label className="label" htmlFor="hq">পণ্য খুঁজে হোমে যোগ করুন</label>
          <input id="hq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="পণ্য বা ক্যাটাগরির নাম লিখুন…" />
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {results.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl border border-[var(--line)] p-2.5">
                <div className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="muted text-xs">{taka(p.price)} · {p.category?.name ?? "—"}</span></div>
                <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={() => feature(p)}>⭐ যোগ</button>
              </li>
            ))}
            {results.length === 0 && <li className="muted text-sm">কোনো অনুমোদিত পণ্য পাওয়া যায়নি।</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
