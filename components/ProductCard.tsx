"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useCart } from "./Providers";
import { toast } from "@/lib/toast";
import { condLabel, imgOf, taka, type Product } from "@/lib/product";

/** 3D টিল্ট কার্ড — মাউসের সাথে হেলে, ছবি ও দাম সামনে ভেসে ওঠে; কার্ড থেকেই কার্টে যোগ করা যায় */
export default function ProductCard({ p, priority = false }: { p: Product; priority?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const out = (p.stock ?? 1) <= 0;

  const move = (e: React.MouseEvent) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateX(${((0.5 - y) * 12).toFixed(2)}deg) rotateY(${((x - 0.5) * 14).toFixed(2)}deg) translateY(-4px)`;
    el.style.setProperty("--gx", `${x * 100}%`); el.style.setProperty("--gy", `${y * 100}%`);
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };

  return (
    <div className="tilt-wrap">
      <article ref={ref} onMouseMove={move} onMouseLeave={leave} className="card tilt overflow-hidden">
        <Link href={`/products/${p.id}`} title={p.name} className="block">
          <div className="relative aspect-[6/5] overflow-hidden bg-black/30">
            <Image src={imgOf(p)} alt={p.name} fill unoptimized sizes="(max-width:768px) 50vw, 25vw" priority={priority} className="pop-sm object-cover" />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute left-2 top-2 flex flex-wrap gap-1">
              <span className={`badge ${p.condition === "old" ? "b-amber" : "b-blue"}`}>{condLabel(p.condition)}</span>
              {out && <span className="badge b-red">স্টক শেষ</span>}
            </div>
          </div>
          <div className="p-3.5 pb-2">
            {p.category && <p className="muted text-[11px]">{p.category.icon} {p.category.name}</p>}
            <h3 className="mt-0.5 line-clamp-2 min-h-10 text-sm font-semibold leading-5">{p.name}</h3>
            <div className="pop mt-2 flex items-center justify-between">
              <p className="gold-text text-lg font-extrabold">{taka(p.price)}</p>
              {!!p.reward && p.reward > 0 && <span className="badge b-green">+{taka(p.reward)} ক্যাশব্যাক</span>}
            </div>
          </div>
        </Link>
        <div className="pop-sm px-3.5 pb-3.5">
          <button
            disabled={out}
            onClick={() => { cart.add({ id: p.id, name: p.name, price: p.price, reward: p.reward, image: p.image }); setAdded(true); toast.success(`${p.name} কার্টে যোগ হয়েছে`); setTimeout(() => setAdded(false), 1800); }}
            className={`btn btn-sm w-full ${added ? "btn-gold" : ""}`}
          >
            {out ? "স্টক শেষ" : added ? "✓ কার্টে যোগ হয়েছে" : "🛒 কার্টে যোগ করুন"}
          </button>
        </div>
      </article>
    </div>
  );
}
