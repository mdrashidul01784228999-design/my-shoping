"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/Providers";
import { toast } from "@/lib/toast";
import { imgOf, taka, type Product } from "@/lib/product";

/** হোম পেজের রঙিন পণ্য কার্ড: ছাড়ের ব্যাজ, কাটা দাম, ১-ক্লিকে কার্ট */
export default function HomeProductCard({ p, priority = false }: { p: Product; priority?: boolean }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const out = (p.stock ?? 1) <= 0;
  const off = p.discount && p.discount > 0 ? Math.round(p.discount) : p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return (
    <article className="hm-pc">
      <Link href={`/products/${p.id}`} title={p.name} className="block">
        <div className="pic">
          {off > 0 && <span className="off">-{off.toLocaleString("bn-BD")}%</span>}
          <Image src={imgOf(p)} alt={p.name} fill unoptimized sizes="(max-width:640px) 50vw, 20vw" priority={priority} />
        </div>
        <div className="body">
          <h3>{p.name}</h3>
          <div className="pr"><b>{taka(p.price)}</b>{p.old_price && p.old_price > p.price ? <s>{taka(p.old_price)}</s> : null}</div>
        </div>
      </Link>
      <button type="button" disabled={out} className={`btn btn-sm add ${added ? "btn-gold" : ""}`}
        onClick={() => { cart.add({ id: p.id, name: p.name, price: p.price, reward: p.reward, image: p.image }); setAdded(true); toast.success(`${p.name} কার্টে যোগ হয়েছে`); setTimeout(() => setAdded(false), 1600); }}>
        {out ? "স্টক শেষ" : added ? "✓ যোগ হয়েছে" : "🛒 কার্টে নিন"}
      </button>
    </article>
  );
}
