"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "./Providers";
import { toast } from "@/lib/toast";

type P = { id: string; name: string; price: number; reward?: number; image?: string | null; sizes?: string[]; colors?: string[]; product_type?: string };

/** কার্টে যোগ: পরিমাণ + (থাকলে) সাইজ ও রং বাছাই। মোবাইলে বাটন পুরো প্রস্থে */
export default function AddToCart({ p, disabled }: { p: P; disabled?: boolean }) {
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [need, setNeed] = useState("");
  const [done, setDone] = useState(false);
  const sizes = p.sizes ?? [], colors = p.colors ?? [];

  const add = () => {
    if (sizes.length && !size) return setNeed("আগে সাইজ বেছে নিন");
    if (colors.length && !color) return setNeed("আগে রং বেছে নিন");
    setNeed("");
    cart.add({ id: p.id, name: p.name, price: p.price, reward: p.reward, image: p.image, size: size || undefined, color: color || undefined, type: p.product_type === "digital" ? "digital" : "physical" }, qty);
    setDone(true); toast.success(`${p.name} (${qty} পিস) কার্টে যোগ হয়েছে`); setTimeout(() => setDone(false), 2500);
  };

  const Opts = ({ label, list, val, set }: { label: string; list: string[]; val: string; set: (v: string) => void }) => (
    <div className="mb-4">
      <p className="mb-2 text-sm font-semibold">{label}{val && <span className="muted font-normal"> : {val}</span>}</p>
      <div className="flex flex-wrap gap-2">
        {list.map((o) => <button key={o} type="button" aria-pressed={val === o} onClick={() => { set(o); setNeed(""); }} className={`chip ${val === o ? "chip-on" : ""}`}>{o}</button>)}
      </div>
    </div>
  );

  return (
    <div className="mt-6">
      {sizes.length > 0 && <Opts label="সাইজ" list={sizes} val={size} set={setSize} />}
      {colors.length > 0 && <Opts label="রং" list={colors} val={color} set={setColor} />}
      <div className="flex flex-wrap items-center gap-3">
        <div className="glass flex items-center rounded-xl">
          <button type="button" className="px-3.5 py-2.5 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="কমান">−</button>
          <span className="w-8 text-center font-bold">{qty}</span>
          <button type="button" className="px-3.5 py-2.5 text-lg" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="বাড়ান">+</button>
        </div>
        <button type="button" disabled={disabled} className="btn btn-gold min-w-0 flex-1 sm:flex-none" onClick={add}>
          {disabled ? "স্টক শেষ" : "🛒 কার্টে যোগ করুন"}
        </button>
        <Link href="/cart" className="btn btn-ghost w-full sm:w-auto">কার্ট দেখুন</Link>
      </div>
      {need && <p className="mt-2 text-sm text-[var(--red)]" role="alert">{need}</p>}
      {done && <p className="mt-2 text-sm text-[var(--green)]">✓ কার্টে যোগ হয়েছে</p>}
    </div>
  );
}
