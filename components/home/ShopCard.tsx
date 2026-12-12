"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/Providers";
import { toast } from "@/lib/toast";
import { imgOf, taka, type Product } from "@/lib/product";
import { useWishlist } from "@/lib/wishlist";
import "./home.css";

/** হোমের হালকা (সাদা) পণ্য কার্ড: ছাড়ের ব্যাজ, পছন্দের হার্ট, পুরনো দাম কাটা, কার্টে যোগ */
export default function ShopCard({ p, priority = false }: { p: Product; priority?: boolean }) {
  const cart = useCart();
  const w = useWishlist();
  const [added, setAdded] = useState(false);
  const out = (p.stock ?? 1) <= 0;
  const off = p.discount && p.discount > 0 ? Math.round(p.discount) : p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const liked = w.has(p.id);

  return (
    <article className="sh-card">
      <Link href={`/products/${p.id}`} title={p.name} className="sh-card-img">
        <Image src={imgOf(p)} alt={p.name} fill unoptimized sizes="(max-width:640px) 46vw, (max-width:1024px) 30vw, 170px" priority={priority} />
        {off > 0 && <span className="sh-off">-{off}%</span>}
        {out && <span className="sh-out">স্টক শেষ</span>}
      </Link>
      <button type="button" className={`sh-heart ${liked ? "on" : ""}`} aria-pressed={liked} aria-label={liked ? "পছন্দ থেকে সরান" : "পছন্দের তালিকায় রাখুন"} onClick={() => { w.toggle(p.id); toast.success(liked ? "পছন্দের তালিকা থেকে সরানো হয়েছে" : "পছন্দের তালিকায় যোগ হয়েছে"); }}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 5 6.2 5c2 0 3.2 1 3.8 2 .6-1 1.8-2 3.8-2 3.3 0 5.3 3.4 3.8 6.8C19.5 16.4 12 21 12 21z" /></svg>
      </button>
      <div className="sh-card-body">
        <Link href={`/products/${p.id}`} className="sh-card-name" title={p.name}>{p.name}</Link>
        <div className="sh-price">
          <b>{taka(p.price)}</b>
          {p.old_price && p.old_price > p.price ? <s>{taka(p.old_price)}</s> : null}
        </div>
        {!!p.reward && p.reward > 0 && <span className="sh-cash">+{taka(p.reward)} ক্যাশব্যাক</span>}
        <button
          type="button"
          disabled={out}
          className={`sh-add ${added ? "done" : ""}`}
          onClick={() => { cart.add({ id: p.id, name: p.name, price: p.price, reward: p.reward, image: p.image }); setAdded(true); toast.success(`${p.name} কার্টে যোগ হয়েছে`); setTimeout(() => setAdded(false), 1600); }}
        >
          {out ? "স্টক শেষ" : added ? "✓ যোগ হয়েছে" : "🛒 কার্টে যোগ করুন"}
        </button>
      </div>
    </article>
  );
}
