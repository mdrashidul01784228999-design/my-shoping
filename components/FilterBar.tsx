"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CONDITIONS, SORTS, type Category } from "@/lib/product";

export type Filters = { q: string; category: string; condition: string; min: string; max: string; sort: string; in_stock: string; type?: string };

/** সার্চ + ক্যাটাগরি + নতুন/পুরনো + দামের সীমা + কম/বেশি দাম সর্ট + স্টক ফিল্টার */
export default function FilterBar({ basePath, categories, current, hideCats = false }: { basePath: string; categories: Category[]; current: Filters; hideCats?: boolean }) {
  const router = useRouter();
  const [f, setF] = useState(current);
  // URL বদলালে (হেডারের সার্চ, ব্যাক বাটন) ফিল্টার ঘরগুলোও নতুন মানে বদলাবে
  const sig = JSON.stringify(current);
  useEffect(() => { setF(current); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (patch: Partial<Filters>) => {
    const n = { ...f, ...patch };
    setF(n);
    const qs = new URLSearchParams();
    (["q", "condition", "min", "max", "in_stock"] as const).forEach((k) => n[k] && qs.set(k, n[k]));
    if (n.sort && n.sort !== "newest") qs.set("sort", n.sort);
    if (basePath === "/products" && n.category) qs.set("category", n.category);
    router.push(qs.toString() ? `${basePath}?${qs}` : basePath);
  };
  const dirty = f.q || f.condition || f.min || f.max || f.in_stock || (f.sort && f.sort !== "newest");

  return (
    <div className="space-y-3">
      {/* সার্চ */}
      <form role="search" onSubmit={(e) => { e.preventDefault(); go({}); }} className="flex gap-2">
        <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className="input" placeholder="🔍 পণ্য খুঁজুন…" aria-label="পণ্য খুঁজুন" />
        <button className="btn">খুঁজুন</button>
      </form>

      {/* ক্যাটাগরি */}
      {!hideCats && <nav aria-label="ক্যাটাগরি" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <Link href="/products" className={`chip ${!f.category ? "chip-on" : ""}`}>সব</Link>
        {categories.map((c) => (
          <Link key={c.id} href={`/category/${c.id}`} className={`chip ${f.category === c.id ? "chip-on" : ""}`}>
            <span>{c.icon}</span>{c.name}{c.count != null && <span className="opacity-60">({c.count})</span>}
          </Link>
        ))}
      </nav>}

      {/* ফিল্টার ও সর্ট */}
      <div className="card flex flex-wrap items-end gap-x-5 gap-y-3 p-4">
        <div>
          <p className="label">অবস্থা</p>
          <div className="flex gap-1.5">{CONDITIONS.map(([k, l]) => <button key={k} onClick={() => go({ condition: k })} className={`chip !py-1 ${f.condition === k ? "chip-on" : ""}`}>{l}</button>)}</div>
        </div>

        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); go({}); }}>
          <div><p className="label">সর্বনিম্ন ৳</p><input className="input !w-24 !py-1.5" type="number" min={0} value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} placeholder="০" /></div>
          <div><p className="label">সর্বোচ্চ ৳</p><input className="input !w-24 !py-1.5" type="number" min={0} value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} placeholder="যেকোনো" /></div>
          <button className="btn btn-ghost btn-sm">প্রয়োগ</button>
        </form>

        <div>
          <p className="label">সাজান</p>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => go({ sort: "price_asc" })} className={`chip !py-1 ${f.sort === "price_asc" ? "chip-on" : ""}`}>↑ কম দাম</button>
            <button onClick={() => go({ sort: "price_desc" })} className={`chip !py-1 ${f.sort === "price_desc" ? "chip-on" : ""}`}>↓ বেশি দাম</button>
            <select className="input !w-auto !py-1.5 text-sm" value={f.sort || "newest"} onChange={(e) => go({ sort: e.target.value })} aria-label="সর্ট">
              {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={f.in_stock === "1"} onChange={(e) => go({ in_stock: e.target.checked ? "1" : "" })} />স্টকে আছে</label>
        {dirty && <button className="btn btn-danger btn-sm mb-1" onClick={() => go({ q: "", condition: "", min: "", max: "", sort: "newest", in_stock: "" })}>✕ ফিল্টার মুছুন</button>}
      </div>
    </div>
  );
}
