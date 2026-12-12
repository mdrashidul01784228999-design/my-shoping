"use client";

import { useEffect, useState } from "react";

/** ব্লকের কারণ বাধ্যতামূলক — ইউজার লগইনের সময় এই কারণটাই দেখতে পাবে */
const QUICK = ["একাধিক ফেক অ্যাকাউন্ট খোলা", "ভুয়া রেফার করে বোনাস নেওয়ার চেষ্টা", "প্রতারণা / ভুয়া অর্ডার", "নিয়ম ভঙ্গ / স্প্যাম আপলোড"];

export default function BlockModal({ title, note, confirmLabel = "ব্লক করুন", onConfirm, onClose }: {
  title: string; note?: string; confirmLabel?: string; onConfirm: (reason: string) => Promise<void> | void; onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = reason.trim().length >= 3;
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onClose]);

  const go = async () => { if (!ok || busy) return; setBusy(true); try { await onConfirm(reason.trim()); } finally { setBusy(false); } };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">🚫 {title}</h2>
        {note && <p className="muted mt-1 text-sm">{note}</p>}
        <p className="label mt-4">ব্লকের কারণ <span className="text-[var(--red)]">*</span> <span className="muted font-normal">(ইউজারকে দেখানো হবে)</span></p>
        <div className="mb-2 flex flex-wrap gap-1.5">{QUICK.map((q) => <button type="button" key={q} onClick={() => setReason(q)} className={`chip !py-1 text-xs ${reason === q ? "chip-on" : ""}`}>{q}</button>)}</div>
        <textarea autoFocus className="input" rows={3} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="কেন ব্লক করা হচ্ছে লিখুন…" />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>বাতিল</button>
          <button type="button" className="btn btn-danger btn-sm" disabled={!ok || busy} onClick={go}>{busy ? "অপেক্ষা করুন…" : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
