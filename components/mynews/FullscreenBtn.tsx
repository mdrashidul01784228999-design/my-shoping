"use client";

import { useEffect, useState } from "react";

/** মেসেঞ্জার ফুল-স্ক্রিন বাটন (ডেস্কটপ ও অ্যান্ড্রয়েডে পুরো স্ক্রিন; আইফোন Safari এ ব্রাউজার এটা দেয় না — তাই বাটন লুকানো থাকে) */
export default function FullscreenBtn({ className = "mn-x" }: { className?: string }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOk(!!document.fullscreenEnabled);
    const f = () => setOn(!!document.fullscreenElement);
    f();
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  if (!ok) return null;
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ((document.querySelector(".mn-app") as HTMLElement | null) ?? document.documentElement).requestFullscreen({ navigationUI: "hide" });
    } catch { /* ব্রাউজার না দিলে কিছু হয় না */ }
  };
  return (
    <button type="button" className={className} onClick={toggle} aria-pressed={on} aria-label={on ? "ফুল স্ক্রিন বন্ধ করুন" : "ফুল স্ক্রিন"} title={on ? "ফুল স্ক্রিন বন্ধ" : "ফুল স্ক্রিন"}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  );
}
