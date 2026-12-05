"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import AuthForm from "@/components/AuthForm";
import { useAuth, useCart } from "@/components/Providers";
import { getRef, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { tk, type Order } from "@/lib/format";

const SHIPPING = Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 60); // শুধু প্রদর্শনের জন্য; আসল চার্জ সার্ভার ঠিক করে

export default function CartPage() {
  const cart = useCart();
  const { user, loading } = useAuth();
  const [f, setF] = useState({ name: "", phone: "", address: "", note: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Order | null>(null);

  useEffect(() => { if (user) setF((p) => ({ ...p, name: p.name || user.name, phone: p.phone || user.phone || "", address: p.address || user.address || "" })); }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const o = await post<Order>("/orders", { ...f, ref: getRef(), items: cart.items.map((i) => ({ id: i.id, qty: i.qty })) });
      cart.clear(); setDone(o); toast.success(`অর্ডার সফল হয়েছে! নম্বর: ${o.order_no}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <div className="text-5xl">🎉</div>
        <h1 className="mt-3 text-2xl font-extrabold gold-text">অর্ডার সফল হয়েছে!</h1>
        <p className="muted mt-2">অর্ডার নম্বর: <b className="text-white">{done.order_no}</b></p>
        <p className="muted">মোট: <b className="text-white">{tk(done.total)}</b> (ক্যাশ অন ডেলিভারি)</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/account?tab=orders" className="btn">আমার অর্ডার</Link><Link href="/products" className="btn btn-ghost">আরও কিনুন</Link></div>
      </div>
    );
  }

  if (!cart.items.length) {
    return <div className="card p-10 text-center"><p className="text-4xl">🛒</p><p className="muted mt-3">আপনার কার্ট খালি</p><Link href="/products" className="btn btn-gold mt-5">পণ্য দেখুন</Link></div>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="lg:col-span-3">
        <h1 className="mb-4 text-2xl font-extrabold">আপনার <span className="gold-text">কার্ট</span></h1>
        <div className="space-y-3">
          {cart.items.map((i) => (
            <div key={i.id} className="card flex items-center gap-3 p-3">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-black/30">
                {i.image && /^https?:/i.test(i.image) && <Image src={i.image} alt={i.name} fill unoptimized className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1"><Link href={`/products/${i.id}`} className="line-clamp-1 font-semibold hover:underline">{i.name}</Link><p className="gold-text text-sm font-bold">{tk(i.price)}</p></div>
              <div className="glass flex items-center rounded-lg text-sm">
                <button className="px-2.5 py-1" onClick={() => cart.setQty(i.id, i.qty - 1)}>−</button><span className="w-6 text-center">{i.qty}</span><button className="px-2.5 py-1" onClick={() => cart.setQty(i.id, i.qty + 1)}>+</button>
              </div>
              <button className="text-[var(--red)]" onClick={() => cart.remove(i.id)} aria-label="মুছুন">✕</button>
            </div>
          ))}
        </div>
      </section>

      <aside className="lg:col-span-2">
        <form onSubmit={submit} className="card sticky top-20 p-5">
          <h2 className="font-bold">অর্ডার সারাংশ</h2>
          <div className="muted mt-3 space-y-1 text-sm">
            <p className="flex justify-between"><span>সাবটোটাল</span><span>{tk(cart.subtotal)}</span></p>
            <p className="flex justify-between"><span>ডেলিভারি চার্জ</span><span>{tk(SHIPPING)}</span></p>
            {cart.reward > 0 && <p className="flex justify-between text-[var(--green)]"><span>💰 অর্ডার সম্পন্ন হলে ক্যাশব্যাক</span><b>+{tk(cart.reward)}</b></p>}
            <div className="glow-line my-2" />
            <p className="flex justify-between text-base font-bold text-white"><span>মোট</span><span className="gold-text">{tk(cart.subtotal + SHIPPING)}</span></p>
          </div>

          {loading ? null : !user ? (
            <p className="mt-4 rounded-xl border border-[var(--gold)]/30 bg-[var(--gold)]/5 p-3 text-sm">👇 অর্ডার করতে নিচে লগইন করুন বা নতুন অ্যাকাউন্ট খুলুন (শুধু নাম, মোবাইল ও পাসওয়ার্ড)।</p>
          ) : (
            <>
              <label className="label mt-4">নাম</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
              <label className="label mt-3">মোবাইল</label><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" required />
              <label className="label mt-3">পুরো ঠিকানা</label><textarea className="input" rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required />
              <label className="label mt-3">নোট (ঐচ্ছিক)</label><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]">{err}</p>}
              <button className="btn btn-gold mt-4 w-full" disabled={busy}>{busy ? "অর্ডার হচ্ছে…" : "অর্ডার নিশ্চিত করুন (ক্যাশ অন ডেলিভারি)"}</button>
            </>
          )}
        </form>
        {!loading && !user && <div className="mt-4"><AuthForm initial="register" /></div>}
      </aside>
    </div>
  );
}
