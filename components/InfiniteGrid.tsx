"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Pagination from "./Pagination";
import ProductCard from "./ProductCard";
import ShopCard from "./home/ShopCard";
import { useUi } from "./UiSettings";
import { api } from "@/lib/client";
import type { Product } from "@/lib/product";

type Meta = { page: number; last_page: number; total: number };

/** অটো-স্ক্রল: নিচে পৌঁছালেই পরের পণ্য নিজে নিজে লোড হয় (সেটিংসে বন্ধ করে বাটন-মোডও রাখা যায়) */
export default function InfiniteGrid({ initial, meta, qs, basePath, keep, variant }: { initial: Product[]; meta: Meta; qs: string; basePath: string; keep: Record<string, string>; variant?: "shop" }) {
  const { ui } = useUi();
  const [items, setItems] = useState(initial);
  const [m, setM] = useState(meta);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);
  const busy = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const more = useCallback(async () => {
    if (busy.current || m.page >= m.last_page) return;
    busy.current = true; setLoading(true); setErr(false);
    try {
      const r = await api<{ products: Product[]; meta: Meta }>(`/products?${qs}&page=${m.page + 1}`, { silent: true });
      setItems((o) => { const seen = new Set(o.map((p) => p.id)); return [...o, ...r.products.filter((p) => !seen.has(p.id))]; });
      setM(r.meta);
    } catch { setErr(true); } finally { busy.current = false; setLoading(false); }
  }, [m.page, m.last_page, qs]);

  // নতুন করে observer বসে → তালিকা ছোট হলে স্ক্রল ছাড়াই পরের পাতা আসে
  useEffect(() => {
    const el = end.current; if (!el || !ui.autoload || err) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: "700px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [more, ui.autoload, err]);

  const done = m.page >= m.last_page;
  return (
    <>
      <div className={variant === "shop" ? "sh-grid sh-grid-4" : "feed-grid stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"}>
        {items.map((p, i) => variant === "shop" ? <ShopCard key={p.id} p={p} priority={i < 4} /> : <ProductCard key={p.id} p={p} priority={i < 4} />)}
        {loading && Array.from({ length: 4 }).map((_, i) => <div key={`s${i}`} className="skel-card" aria-hidden />)}
      </div>

      <div ref={end} className="feed-end">
        {err ? (
          <button className="btn btn-ghost" onClick={() => { setErr(false); more(); }}>⚠️ লোড হয়নি — আবার চেষ্টা করুন</button>
        ) : done ? (
          <p className="muted text-sm">🎉 সব {m.total.toLocaleString("bn-BD")}টি পণ্য দেখা হয়ে গেছে</p>
        ) : !ui.autoload ? (
          <button className="btn" onClick={more} disabled={loading}>{loading ? "লোড হচ্ছে…" : "⬇ আরও পণ্য দেখুন"}</button>
        ) : (
          <span className="feed-dots" aria-label="আরও লোড হচ্ছে"><i /><i /><i /></span>
        )}
      </div>

      {/* গুগল ও JS ছাড়া ব্রাউজারের জন্য পেজ-লিংক (দেখা যায় না) */}
      <div className="sr-only"><Pagination basePath={basePath} params={keep} page={meta.page} last={meta.last_page} /></div>
    </>
  );
}
