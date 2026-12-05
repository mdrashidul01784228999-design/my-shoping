"use client";

import { useEffect, useState } from "react";

const DEV = { m: { label: "📱 মোবাইল", w: 390 }, t: { label: "📟 ট্যাবলেট", w: 768 }, d: { label: "🖥️ ডেস্কটপ", w: 0 } } as const;

/** ওয়েবসাইট/অ্যাপ/সফটওয়্যারের লাইভ প্রিভিউ: পপআপে ফোন/ট্যাব/ডেস্কটপ মাপে দেখা যায়। ক্রেতা কেনার আগেই আসল জিনিস ঘুরে দেখে */
export default function LivePreview({ url, title, className = "btn btn-ghost !h-auto !rounded-2xl !px-5" }: { url: string; title: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [dev, setDev] = useState<keyof typeof DEV>("d");
  const ok = /^https?:\/\/[^\s]+$/i.test(url);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open]);

  if (!ok) return null;
  const w = DEV[dev].w;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>👁️ লাইভ প্রিভিউ</button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={`${title} — লাইভ প্রিভিউ`} className="fixed inset-0 z-[80] flex flex-col bg-black/85 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#0b0b12] px-3 py-2 text-white">
            <b className="min-w-0 flex-1 truncate text-sm">👁️ {title}</b>
            <div className="flex gap-1" role="radiogroup" aria-label="স্ক্রিনের মাপ">
              {(Object.keys(DEV) as (keyof typeof DEV)[]).map((k) => <button key={k} type="button" role="radio" aria-checked={dev === k} onClick={() => setDev(k)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${dev === k ? "bg-white text-black" : "bg-white/10"}`}>{DEV[k].label}</button>)}
            </div>
            <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold">↗ নতুন ট্যাবে</a>
            <button type="button" onClick={() => setOpen(false)} aria-label="বন্ধ করুন" className="rounded-lg bg-red-500/80 px-3 py-1 text-sm font-bold">✕</button>
          </div>
          <div className="flex min-h-0 flex-1 justify-center overflow-auto p-2 md:p-4">
            <iframe
              src={url} title={`${title} — প্রিভিউ`} loading="lazy" referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-forms allow-popups allow-same-origin"
              className="h-full rounded-xl border border-white/15 bg-white"
              style={{ width: w ? `${w}px` : "100%", maxWidth: "100%" }}
            />
          </div>
          <p className="bg-[#0b0b12] px-3 py-1.5 text-center text-[11px] text-white/60">খালি দেখালে সাইটটি অন্য সাইটের ভেতরে খোলা বন্ধ রেখেছে — “নতুন ট্যাবে” চেপে দেখুন। প্রিভিউয়ে কোনো পাসওয়ার্ড/তথ্য দেবেন না।</p>
        </div>
      )}
    </>
  );
}
