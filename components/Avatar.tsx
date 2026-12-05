"use client";

import { useEffect, useState } from "react";
import { fileUrl } from "@/lib/mynews";

/** প্রোফাইল ছবি (না থাকলে বা লোড না হলে নামের প্রথম অক্ষর) + ভেরিফাইড টিক */
export function VerifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-grid h-4 w-4 place-items-center rounded-full bg-sky-500 text-[10px] font-black leading-none text-white shadow-[0_0_0_2px_rgba(14,165,233,.25)] ${className}`} title="ভেরিফাইড — অ্যাডমিন যাচাই করেছেন" aria-label="ভেরিফাইড">✓</span>
  );
}

export default function Avatar({ src, name, size = 40 }: { src?: string | null; name?: string | null; size?: number }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [src]); // নতুন ছবি দিলে আবার চেষ্টা করবে
  const url = fileUrl(src);
  const ok = !!url && !bad;
  return ok ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name ?? "প্রোফাইল"} width={size} height={size} loading="lazy" onError={() => setBad(true)} className="shrink-0 rounded-full object-cover ring-1 ring-white/15" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 font-bold ring-1 ring-white/15" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
      {(name ?? "M").trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

/** ★★★★☆ (রেটিং দেখানো) */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" style={{ fontSize: size }} aria-label={`${value} / 5`} role="img">
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= Math.round(value) ? "text-[var(--gold)]" : "text-white/20"}>★</span>)}
    </span>
  );
}
