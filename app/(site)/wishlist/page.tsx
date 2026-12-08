"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ShopCard from "@/components/home/ShopCard";
import { api } from "@/lib/client";
import type { Product } from "@/lib/product";
import { useWishlist } from "@/lib/wishlist";
import "@/components/home/home.css";

/** পছন্দের তালিকা — ব্রাউজারে রাখা পণ্যগুলো এক জায়গায় */
export default function WishlistPage() {
  const { ids } = useWishlist();
  const [items, setItems] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const list = await Promise.all(ids.map((id) => api<Product>(`/products/${encodeURIComponent(id)}`, { silent: true }).catch(() => null)));
      if (!live) return;
      setItems(list.filter((p): p is Product => !!p && !!p.id));
      setReady(true);
    })();
    return () => { live = false; };
  }, [ids]);

  return (
    <div className="sh-page" style={{ background: "transparent" }}>
      <div className="sh-wrap" style={{ padding: 0 }}>
        <div className="sh-h"><h2><span className="st" aria-hidden>♥</span> আমার <em>পছন্দের তালিকা</em></h2><Link href="/products">আরও পণ্য দেখুন →</Link></div>
        {!ready && ids.length > 0 ? <p className="muted">লোড হচ্ছে…</p> : items.length === 0 ? (
          <div className="sh-empty">
            <p className="big" aria-hidden>🤍</p>
            <p style={{ fontWeight: 700, marginTop: 8 }}>পছন্দের তালিকা খালি</p>
            <p className="muted" style={{ marginTop: 4, fontSize: ".9rem" }}>পণ্যের কার্ডে ♡ চাপলে এখানে জমা হবে।</p>
            <Link href="/products" className="btn btn-gold" style={{ marginTop: 16 }}>পণ্য দেখুন</Link>
          </div>
        ) : <div className="sh-grid">{items.map((p) => <ShopCard key={p.id} p={p} />)}</div>}
      </div>
    </div>
  );
}
