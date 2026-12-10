"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AuthForm from "@/components/AuthForm";
import { cartKey, useAuth, useCart, type CartItem } from "@/components/Providers";
import { getRef, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { tk, type Order } from "@/lib/format";

const SHIPPING = Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 60); // শুধু প্রদর্শনের জন্য; আসল চার্জ সার্ভার ঠিক করে
const PHONE_RX = /^(?:\+?88)?01[3-9]\d{8}$/;

export default function CartPage() {
  const cart = useCart();
  const { user, loading } = useAuth();
  const [f, setF] = useState({ name: "", phone: "", address: "", note: "" });
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Order | null>(null);
  const [removed, setRemoved] = useState<CartItem | null>(null); // শেষ মোছা পণ্য — "ফিরিয়ে আনুন"
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (user) setF((p) => ({ ...p, name: p.name || user.name, phone: p.phone || user.phone || "", address: p.address || user.address || "" }));
  }, [user]);
  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);

  const physical = cart.hasPhysical;
  const shipping = physical ? SHIPPING : 0;
  const total = cart.subtotal + shipping;
  const phoneOk = PHONE_RX.test(f.phone.replace(/[\s-]/g, ""));
  const addrOk = !physical || f.address.trim().length >= 6;
  const nameOk = f.name.trim().length >= 2;
  const infoOk = phoneOk && addrOk && nameOk;
  // তথ্য আগে থেকেই ঠিক থাকলে ফর্ম গুটানো থাকে — এক ট্যাপেই অর্ডার; ভুল/খালি থাকলে নিজে খুলে যায়
  const showFields = editing || !infoOk;

  const removeItem = (i: CartItem) => {
    cart.remove(i.key);
    setRemoved(i);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setRemoved(null), 8000);
  };
  const undo = () => {
    if (!removed) return;
    const { key: _k, qty, ...rest } = removed; void _k;
    cart.add(rest, qty); setRemoved(null);
  };
  const clearAll = () => {
    if (!confirm("কার্টের সব পণ্য মুছে ফেলবেন?")) return;
    cart.clear(); setRemoved(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!nameOk) { setEditing(true); return setErr("আপনার নাম লিখুন"); }
    if (!phoneOk) { setEditing(true); return setErr("সঠিক মোবাইল নম্বর দিন (যেমন 01712345678)"); }
    if (!addrOk) { setEditing(true); return setErr("পুরো ঠিকানা লিখুন (কমপক্ষে ৬ অক্ষর)"); }
    setBusy(true);
    try {
      const o = await post<Order>("/orders", {
        name: f.name.trim(), phone: f.phone.trim(), address: physical ? f.address.trim() : undefined, note: f.note.trim() || undefined,
        ref: getRef(),
        items: cart.items.map((i) => ({ id: i.id, qty: i.qty, size: i.size || undefined, color: i.color || undefined })),
      });
      cart.clear(); setRemoved(null); setDone(o); toast.success(`অর্ডার সফল হয়েছে! নম্বর: ${o.order_no}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <div className="text-5xl">🎉</div>
        <h1 className="mt-3 text-2xl font-extrabold gold-text">অর্ডার সফল হয়েছে!</h1>
        <p className="muted mt-2">অর্ডার নম্বর: <b className="text-white">{done.order_no}</b></p>
        <p className="muted">মোট: <b className="text-white">{tk(done.total)}</b> (ক্যাশ অন ডেলিভারি)</p>
        <p className="muted mt-3 text-xs">ভুল হলে “আমার অর্ডার” থেকে অপেক্ষমাণ অর্ডার নিজেই বাতিল করতে পারবেন।</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/account?tab=orders" className="btn">আমার অর্ডার</Link><Link href="/products" className="btn btn-ghost">আরও কিনুন</Link></div>
      </div>
    );
  }

  if (!cart.items.length) {
    return (
      <div className="card p-10 text-center">
        <p className="text-4xl">🛒</p><p className="muted mt-3">আপনার কার্ট খালি</p>
        <Link href="/products" className="btn btn-gold mt-5">পণ্য দেখুন</Link>
        {removed && <p className="mt-4 text-sm"><button type="button" onClick={undo} className="underline">↩ “{removed.name}” ফিরিয়ে আনুন</button></p>}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="lg:col-span-3">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">আপনার <span className="gold-text">কার্ট</span> <span className="muted text-sm font-normal">({cart.count} পিস)</span></h1>
          <button type="button" onClick={clearAll} className="text-xs text-[var(--red)] underline">🗑 সব মুছুন</button>
        </div>

        <div className="space-y-3">
          {cart.items.map((i) => (
            <div key={i.key || cartKey(i.id, i.size, i.color)} className="card flex items-center gap-3 p-3">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-black/30">
                {i.image && /^https?:/i.test(i.image) && <Image src={i.image} alt={i.name} fill unoptimized className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/products/${i.id}`} className="line-clamp-1 font-semibold hover:underline">{i.name}</Link>
                {(i.size || i.color) && <p className="muted mt-0.5 text-xs">{[i.size && `সাইজ: ${i.size}`, i.color && `রং: ${i.color}`].filter(Boolean).join(" · ")}</p>}
                <p className="gold-text text-sm font-bold">{tk(i.price)} <span className="muted text-xs font-normal">× {i.qty} = {tk(i.price * i.qty)}</span></p>
              </div>
              <div className="glass flex items-center rounded-lg text-sm">
                <button type="button" className="px-2.5 py-1" onClick={() => cart.setQty(i.key, i.qty - 1)} disabled={i.qty <= 1} aria-label="কমান">−</button>
                <span className="w-6 text-center">{i.qty}</span>
                <button type="button" className="px-2.5 py-1" onClick={() => cart.setQty(i.key, i.qty + 1)} disabled={i.qty >= 20} aria-label="বাড়ান">+</button>
              </div>
              <button type="button" className="grid h-8 w-8 place-items-center rounded-full border border-red-400/30 text-[var(--red)] transition hover:bg-red-400/10" onClick={() => removeItem(i)} aria-label={`${i.name} মুছুন`} title="কার্ট থেকে সরান">✕</button>
            </div>
          ))}
        </div>

        {removed && (
          <div className="card mt-3 flex items-center justify-between gap-3 p-3 text-sm" role="status">
            <span className="muted line-clamp-1">“{removed.name}” সরানো হয়েছে</span>
            <button type="button" onClick={undo} className="btn btn-ghost !py-1.5">↩ ফিরিয়ে আনুন</button>
          </div>
        )}

        <button type="button" className="btn btn-gold mt-4 w-full lg:hidden" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          অর্ডার করুন · {tk(total)} ↓
        </button>
      </section>

      <aside className="lg:col-span-2">
        <form ref={formRef} onSubmit={submit} className="card sticky top-20 scroll-mt-20 p-5">
          <h2 className="font-bold">অর্ডার সারাংশ</h2>
          <div className="muted mt-3 space-y-1 text-sm">
            <p className="flex justify-between"><span>সাবটোটাল</span><span>{tk(cart.subtotal)}</span></p>
            <p className="flex justify-between"><span>ডেলিভারি চার্জ</span><span>{physical ? tk(shipping) : "ফ্রি (ডিজিটাল)"}</span></p>
            {cart.reward > 0 && <p className="flex justify-between text-[var(--green)]"><span>💰 অর্ডার সম্পন্ন হলে ক্যাশব্যাক</span><b>+{tk(cart.reward)}</b></p>}
            <div className="glow-line my-2" />
            <p className="flex justify-between text-base font-bold text-white"><span>মোট</span><span className="gold-text">{tk(total)}</span></p>
          </div>

          {loading ? null : !user ? (
            <p className="mt-4 rounded-xl border border-[var(--gold)]/30 bg-[var(--gold)]/5 p-3 text-sm">👇 অর্ডার করতে নিচে লগইন করুন বা নতুন অ্যাকাউন্ট খুলুন (শুধু নাম, মোবাইল ও পাসওয়ার্ড)।</p>
          ) : (
            <>
              {!showFields ? (
                <div className="glass mt-4 rounded-xl p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="muted text-xs">📦 এখানে পাঠানো হবে</p>
                      <p className="mt-1 font-semibold">{f.name} · {f.phone}</p>
                      {physical && <p className="muted mt-0.5 line-clamp-2">{f.address}</p>}
                    </div>
                    <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-xs underline">বদলান</button>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <label className="label" htmlFor="o-name">নাম</label>
                  <input id="o-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required />
                  <label className="label mt-3" htmlFor="o-phone">মোবাইল</label>
                  <input id="o-phone" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
                  {f.phone && !phoneOk && <p className="mt-1 text-xs text-[var(--red)]">সঠিক বাংলাদেশি নম্বর দিন</p>}
                  {physical && (<>
                    <label className="label mt-3" htmlFor="o-addr">পুরো ঠিকানা</label>
                    <textarea id="o-addr" className="input" rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} autoComplete="street-address" required />
                  </>)}
                  <label className="label mt-3" htmlFor="o-note">নোট (ঐচ্ছিক)</label>
                  <input id="o-note" className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
                  {infoOk && <button type="button" onClick={() => setEditing(false)} className="mt-2 text-xs underline">✓ তথ্য ঠিক আছে</button>}
                </div>
              )}
              {!physical && <p className="muted mt-3 text-xs">ডিজিটাল পণ্য — ঠিকানা লাগবে না, ফোন/WhatsApp-এ পাঠানো হবে।</p>}
              {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
              <button className="btn btn-gold mt-4 w-full !py-3 text-base" disabled={busy}>{busy ? "অর্ডার হচ্ছে…" : `✅ অর্ডার করুন · ${tk(total)}`}</button>
              <p className="muted mt-2 text-center text-xs">ক্যাশ অন ডেলিভারি · অপেক্ষমাণ অবস্থায় বাতিল করা যাবে</p>
            </>
          )}
        </form>
        {!loading && !user && <div className="mt-4"><AuthForm initial="register" /></div>}
      </aside>
    </div>
  );
}
