"use client";

import { useEffect, useState } from "react";

const bn = (n: number) => n.toLocaleString("bn-BD", { minimumIntegerDigits: 2, useGrouping: false });

/** রঙিন অফার ব্যানার: শিরোনাম + ছাড় % + (থাকলে) কাউন্টডাউন। সময় শেষ হলে নিজে থেকেই লুকিয়ে যায় */
export default function OfferBanner({ title, endsAt, off, price, oldPrice }: { title?: string | null; endsAt?: string | null; off: number; price: string; oldPrice?: string }) {
  const end = endsAt ? new Date(endsAt).getTime() : 0;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!end) return;
    setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t);
  }, [end]);

  const left = end && now !== null ? Math.max(0, end - now) : null;
  if (end && left === 0) return null;   // অফার শেষ
  const s = left === null ? null : Math.floor(left / 1000);
  const parts = s === null ? null : [["দিন", Math.floor(s / 86400)], ["ঘণ্টা", Math.floor((s % 86400) / 3600)], ["মিনিট", Math.floor((s % 3600) / 60)], ["সেকেন্ড", s % 60]] as const;

  return (
    <section aria-label="অফার" className="lp-offer">
      <div className="lp-offer-in">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="lp-offer-ico" aria-hidden>🎁</span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest opacity-90">⚡ সীমিত সময়ের অফার</p>
            <h2 className="text-balance text-xl font-extrabold leading-tight md:text-2xl">{title || "স্পেশাল অফার চলছে!"}</h2>
            <p className="mt-0.5 text-sm font-semibold opacity-95">{off > 0 && <span className="mr-2 rounded-full bg-white/25 px-2 py-0.5 font-extrabold">{off.toLocaleString("bn-BD")}% ছাড়</span>}এখনই {price}{oldPrice && <s className="ml-2 opacity-70">{oldPrice}</s>}</p>
          </div>
        </div>
        {parts && (
          <div className="flex shrink-0 gap-1.5 text-center" role="timer" aria-label="অফার শেষ হতে বাকি">
            {parts.map(([l, v]) => <div key={l} className="lp-tbox"><b className="block text-xl leading-none tabular-nums md:text-2xl">{bn(v)}</b><span className="text-[10px] font-semibold opacity-90">{l}</span></div>)}
          </div>
        )}
      </div>
    </section>
  );
}
