"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "./Providers";
import { tk } from "@/lib/format";
import { toast } from "@/lib/toast";
import { SHOW_FACEBOOK } from "@/lib/features";

export const SHARE_PROFIT = Number(process.env.NEXT_PUBLIC_SHARE_PROFIT ?? 2); // ব্যাকএন্ডের SHARE_PROFIT এর সমান রাখুন

export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    try { const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } catch { return false; }
  }
}

/** পণ্যের শেয়ার লিংক: লগইন থাকলে লিংকে নিজের আইডি (?ref=) যুক্ত হয় — ওই লিংক থেকে বিক্রি হলে প্রতি পিসে প্রফিট */
export default function ShareBox({ path, name }: { path: string; name: string }) {
  const { user } = useAuth();
  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setOrigin(window.location.origin); setCanShare(typeof navigator.share === "function"); }, []);

  const url = origin + path + (user ? `?ref=${user.id}` : "");
  const text = `${name} — এই লিংকে দেখুন`;

  return (
    <div className="mt-5 rounded-xl border border-white/10 p-4 text-sm">
      <p className="font-semibold">🔗 শেয়ার করুন {user && <span className="text-[var(--green)]">· প্রতি পিস বিক্রিতে আপনার প্রফিট {tk(SHARE_PROFIT)}</span>}</p>
      {!user && <p className="muted mt-1 text-xs"><Link href="/login" className="text-[var(--gold)] underline">লগইন</Link> করে শেয়ার করলে প্রতি পিস বিক্রিতে {tk(SHARE_PROFIT)} প্রফিট পাবেন।</p>}
      <div className="mt-3 flex gap-2">
        <input readOnly className="input flex-1 !py-1.5 text-xs" value={url} onFocus={(e) => e.currentTarget.select()} aria-label="শেয়ার লিংক" />
        <button type="button" className="btn btn-sm" onClick={async () => { const ok = await copyText(url); ok ? toast.success("লিংক কপি হয়েছে") : toast.error("কপি করা যায়নি — লিংক বেছে নিয়ে কপি করুন"); }}>📋 কপি</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`}>WhatsApp</a>
        {SHOW_FACEBOOK && <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>Facebook</a>}
        <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}>Telegram</a>
        {canShare && <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.share({ title: name, text, url }).catch(() => {})}>📤 আরও…</button>}
      </div>
    </div>
  );
}
