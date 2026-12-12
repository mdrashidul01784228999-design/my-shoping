"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./quickorder.css";
import AuthForm from "@/components/AuthForm";
import { useAuth } from "@/components/Providers";
import { getRef, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { tk, type Order } from "@/lib/format";

const SHIPPING = Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 60); // শুধু প্রদর্শন; আসল চার্জ সার্ভার ঠিক করে

export type QoProduct = { id: string; name: string; price: number; reward?: number; image?: string | null; sizes?: string[]; colors?: string[]; product_type?: string };

/** "এখনই অর্ডার": কার্ট ছাড়াই যেকোনো পণ্য এক পপআপেই কনফার্ম (ক্যাশ অন ডেলিভারি) */
export default function QuickOrder({ p, qty: q0 = 1, onClose }: { p: QoProduct; qty?: number; onClose: () => void }) {
  const { user, loading } = useAuth();
  const [qty, setQty] = useState(q0);
  const sizes = p.sizes ?? [], colors = p.colors ?? [];
  const [size, setSize] = useState(sizes[0] ?? "");
  const [color, setColor] = useState(colors[0] ?? "");
  const [f, setF] = useState({ name: "", phone: "", address: "", note: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Order | null>(null);
  const digital = p.product_type === "digital";

  useEffect(() => { if (user) setF((x) => ({ ...x, name: x.name || user.name, phone: x.phone || user.phone || "", address: x.address || user.address || "" })); }, [user]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (sizes.length && !size) return setErr("আগে সাইজ বেছে নিন");
    if (colors.length && !color) return setErr("আগে রং বেছে নিন");
    setBusy(true);
    try {
      const o = await post<Order>("/orders", { ...f, ref: getRef(), items: [{ id: p.id, qty, size: size || undefined, color: color || undefined }] });
      setDone(o); toast.success(`অর্ডার সফল হয়েছে! নম্বর: ${o.order_no}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const Opts = ({ label, list, val, set }: { label: string; list: string[]; val: string; set: (v: string) => void }) => (
    <div className="qo-opt"><p>{label}{val && <em> : {val}</em>}</p>
      <div>{list.map((o) => <button key={o} type="button" aria-pressed={val === o} className={val === o ? "on" : ""} onClick={() => { set(o); setErr(""); }}>{o}</button>)}</div>
    </div>
  );

  const ship = digital ? 0 : SHIPPING;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="qo-back" role="dialog" aria-modal="true" aria-label="অর্ডার কনফার্ম" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="qo-box">
        <button type="button" className="qo-x" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        {done ? (
          <div className="qo-done">
            <div className="big">🎉</div>
            <h3>অর্ডার সফল হয়েছে!</h3>
            <p>অর্ডার নম্বর: <b>{done.order_no}</b></p>
            <p>মোট: <b>{tk(done.total)}</b> (ক্যাশ অন ডেলিভারি)</p>
            <div className="row"><Link href="/account?tab=orders" onClick={onClose}>আমার অর্ডার</Link><button type="button" onClick={onClose}>আরও কিনুন</button></div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h3>⚡ অর্ডার কনফার্ম করুন</h3>
            <div className="qo-prod">
              {p.image && /^https?:/i.test(p.image) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" />}
              <div><b>{p.name}</b><span>{tk(p.price)}</span></div>
              <div className="qo-qty"><button type="button" onClick={() => setQty((x) => Math.max(1, x - 1))} aria-label="কমান">−</button><span>{qty}</span><button type="button" onClick={() => setQty((x) => Math.min(20, x + 1))} aria-label="বাড়ান">+</button></div>
            </div>
            {sizes.length > 0 && <Opts label="সাইজ" list={sizes} val={size} set={setSize} />}
            {colors.length > 0 && <Opts label="রং" list={colors} val={color} set={setColor} />}
            <div className="qo-sum">
              <p><span>সাবটোটাল</span><span>{tk(p.price * qty)}</span></p>
              <p><span>ডেলিভারি চার্জ</span><span>{ship ? tk(ship) : "ফ্রি"}</span></p>
              <p className="t"><span>মোট</span><span>{tk(p.price * qty + ship)}</span></p>
            </div>
            {loading ? null : !user ? (
              <>
                <p className="qo-note">👇 অর্ডার করতে লগইন করুন বা নতুন অ্যাকাউন্ট খুলুন (নাম, মোবাইল ও পাসওয়ার্ড)।</p>
                <AuthForm initial="register" />
              </>
            ) : (
              <>
                <label>নাম<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
                <label>মোবাইল<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} required /></label>
                <label>পুরো ঠিকানা<textarea rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required={!digital} /></label>
                <label>নোট (ঐচ্ছিক)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
                {err && <p className="qo-err" role="alert">{err}</p>}
                <button className="qo-go" disabled={busy}>{busy ? "অর্ডার হচ্ছে…" : "✅ অর্ডার নিশ্চিত করুন (ক্যাশ অন ডেলিভারি)"}</button>
              </>
            )}
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
