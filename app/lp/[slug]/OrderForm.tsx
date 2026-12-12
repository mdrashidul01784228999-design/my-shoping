"use client";

import { useState } from "react";
import { post } from "@/lib/client";
import { tk } from "@/lib/format";

type Done = { order_no: string; total: number; name: string; phone: string };
type Props = { slug: string; productName: string; price: number; shipping: number; digital: boolean; stock: number; sizes: string[]; colors: string[]; color: string; colorB?: string; onColor?: string; whatsapp?: string | null; cta: string };

/** ল্যান্ডিং পেজের অর্ডার ফর্ম — লগইন লাগে না, ক্যাশ অন ডেলিভারি */
export default function OrderForm({ slug, productName, price, shipping, digital, stock, sizes, colors, color, colorB, onColor, whatsapp, cta }: Props) {
  const [f, setF] = useState({ name: "", phone: "", address: "", note: "", size: "", color: "", website: "" });
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const max = digital ? 10 : Math.max(0, Math.min(10, stock));
  const total = price * qty + shipping;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (sizes.length && !f.size) return setErr("সাইজ/ভ্যারিয়েন্ট বেছে নিন");
    if (colors.length && !f.color) return setErr("রং বেছে নিন");
    setBusy(true);
    try {
      setDone(await post<Done>(`/lp/${encodeURIComponent(slug)}/order`, { name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim() || undefined, note: f.note.trim() || undefined, qty, size: f.size || undefined, color: f.color || undefined, website: f.website }, { silent: true }));
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  if (done) {
    const wa = whatsapp ? `https://wa.me/88${whatsapp}?text=${encodeURIComponent(`আসসালামু আলাইকুম, আমি "${productName}" অর্ডার করেছি। অর্ডার নম্বর: ${done.order_no}`)}` : "";
    return (
      <div role="status" className="rounded-3xl border border-emerald-400/40 bg-emerald-500/10 p-6 text-center">
        <p className="text-5xl">🎉</p>
        <h3 className="mt-2 text-xl font-extrabold">অর্ডার সম্পন্ন হয়েছে!</h3>
        <p className="mt-1 text-sm">অর্ডার নম্বর: <b className="select-all tracking-wider">{done.order_no}</b></p>
        <p className="muted mt-1 text-sm">মোট {tk(done.total)} · বিক্রেতা শিগগির <b>{done.phone}</b> নম্বরে ফোন করে কনফার্ম করবেন।</p>
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-4">💬 WhatsApp এ জানান</a>}
      </div>
    );
  }
  if (max === 0) return <p className="rounded-2xl border border-red-400/40 bg-red-500/10 p-5 text-center font-bold">😔 দুঃখিত, এই পণ্যের স্টক শেষ</p>;

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <input tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" value={f.website} onChange={set("website")} />
      {sizes.length > 0 && (
        <div><p className="label">সাইজ / ভ্যারিয়েন্ট</p><div className="flex flex-wrap gap-2" role="radiogroup">{sizes.map((s) => <button type="button" role="radio" aria-checked={f.size === s} key={s} onClick={() => setF((p) => ({ ...p, size: s }))} className={`chip ${f.size === s ? "chip-on" : ""}`}>{s}</button>)}</div></div>
      )}
      {colors.length > 0 && (
        <div><p className="label">রং</p><div className="flex flex-wrap gap-2" role="radiogroup">{colors.map((s) => <button type="button" role="radio" aria-checked={f.color === s} key={s} onClick={() => setF((p) => ({ ...p, color: s }))} className={`chip ${f.color === s ? "chip-on" : ""}`}>{s}</button>)}</div></div>
      )}
      <div><label className="label" htmlFor="lp-name">আপনার নাম *</label><input id="lp-name" className="input" required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={set("name")} placeholder="পূর্ণ নাম" /></div>
      <div><label className="label" htmlFor="lp-phone">মোবাইল নম্বর *</label><input id="lp-phone" className="input" required type="tel" inputMode="numeric" autoComplete="tel" maxLength={14} value={f.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" /></div>
      <div><label className="label" htmlFor="lp-addr">{digital ? "ঠিকানা (ঐচ্ছিক)" : "পুরো ঠিকানা *"}</label><textarea id="lp-addr" className="input min-h-[76px]" required={!digital} maxLength={255} autoComplete="street-address" value={f.address} onChange={set("address")} placeholder="বাসা/রোড, থানা, জেলা" /></div>
      <div className="flex items-center justify-between gap-3">
        <span className="label !mb-0">পরিমাণ</span>
        <div className="flex items-center gap-1" role="group" aria-label="পরিমাণ">
          <button type="button" className="btn btn-ghost btn-sm !h-9 !w-9" aria-label="কমান" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}>−</button>
          <output className="w-10 text-center text-lg font-extrabold">{qty}</output>
          <button type="button" className="btn btn-ghost btn-sm !h-9 !w-9" aria-label="বাড়ান" disabled={qty >= max} onClick={() => setQty((q) => q + 1)}>＋</button>
        </div>
      </div>
      <div><label className="label" htmlFor="lp-note">নোট (ঐচ্ছিক)</label><input id="lp-note" className="input" maxLength={255} value={f.note} onChange={set("note")} placeholder="যেমন: বিকালে ফোন দিন" /></div>

      <dl className="space-y-1 rounded-2xl bg-white/5 p-3 text-sm">
        <div className="flex justify-between"><dt className="muted">পণ্যের দাম ({qty} পিস)</dt><dd>{tk(price * qty)}</dd></div>
        <div className="flex justify-between"><dt className="muted">ডেলিভারি চার্জ</dt><dd>{shipping ? tk(shipping) : "ফ্রি"}</dd></div>
        <div className="flex justify-between border-t border-white/10 pt-1 text-base font-extrabold"><dt>সর্বমোট</dt><dd>{tk(total)}</dd></div>
      </dl>
      {err && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-2.5 text-sm text-red-300">⚠️ {err}</p>}
      <button disabled={busy} className="lp-submit w-full rounded-2xl py-3.5 text-lg font-extrabold shadow-lg transition active:scale-[.98] disabled:opacity-60" style={{ background: `linear-gradient(135deg, ${color}, ${colorB ?? color})`, color: onColor ?? "#fff" }}>
        {busy ? "অর্ডার হচ্ছে…" : `🛒 ${cta} — ${tk(total)}`}
      </button>
      <p className="muted text-center text-xs">💵 ক্যাশ অন ডেলিভারি · পণ্য হাতে পেয়ে টাকা দিন</p>
    </form>
  );
}
