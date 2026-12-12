"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./Providers";
import { SHARE_PROFIT } from "./ShareBox";
import { tk } from "@/lib/format";

/**
 * প্রথমবার সাইটে ঢুকলে একবার দেখানো গাইড: কী কী করা যায় + কীভাবে আয় করতে হয় + টাকা তোলার নিয়ম।
 * • শুধু একটি ওভারলে — সাইটের কোনো লজিক/ডেটা/রুট বদলায়নি। দেখা হলে ব্রাউজারে (localStorage) মনে রাখে।
 * • ফুটারের "📖 আয়ের গাইড" বাটনে (ms:guide ইভেন্ট) যেকোনো সময় আবার খোলা যায়।
 */
const KEY = "ms-guide-v1";
const SKIP = [/^\/admin/, /^\/real_shop/, /^\/games\//, /^\/lp\//, /^\/login/, /^\/register/, /^\/mynews\/chat/, /^\/footers/];

const DO = [
  { i: "🛍️", t: "কেনাকাটা", d: "নতুন, ডিজিটাল ও পুরনো পণ্য — ক্যাশ অন ডেলিভারি", href: "/products" },
  { i: "🏬", t: "3D মল", d: "ভার্চুয়াল মলে ঘুরে দোকানে ঢুকে পণ্য দেখুন", href: "/real_shop" },
  { i: "🎮", t: "গেম", d: "খেলুন, পয়েন্ট জমান", href: "/games" },
  { i: "📰", t: "মাইনিউজ", d: "পোস্ট করুন, মেসেজ করুন, নতুন বন্ধু পান", href: "/mynews" },
  { i: "🏪", t: "নিজের পণ্য বিক্রি", d: "অ্যাকাউন্টে পণ্য যোগ করে নিজের স্টোর চালান", href: "/account?tab=products" },
  { i: "🎁", t: "রেফার", d: "বন্ধুকে ডেকে বোনাস পান", href: "/account?tab=refer" },
];

const EARN = [
  { i: "💸", t: "ক্যাশব্যাক", d: "রেজিস্ট্রেশন করে পণ্য কিনুন। অর্ডার সম্পন্ন হলে প্রতি পিসে নির্ধারিত ক্যাশব্যাক সরাসরি আপনার ওয়ালেটে জমা হবে।", href: "/products", go: "পণ্য দেখুন" },
  { i: "🔗", t: "শেয়ার করে প্রফিট", d: `যেকোনো পণ্যের শেয়ার লিংক বন্ধুদের পাঠান (লগইন থাকলে লিংকে আপনার আইডি যুক্ত হয়)। ওই লিংক থেকে বিক্রি হলে প্রতি পিসে ${tk(SHARE_PROFIT)} প্রফিট।`, href: "/products", go: "পণ্য খুলুন" },
  { i: "👥", t: "রেফার বোনাস", d: "অ্যাকাউন্ট → রেফার থেকে নিজের লিংক বা কোড বন্ধুদের দিন। তারা জয়েন করলে আপনি বোনাস পাবেন।", href: "/account?tab=refer", go: "রেফার লিংক" },
  { i: "🎮", t: "গেম খেলে", d: "গেম খেললে পয়েন্ট জমে। রাত ১২টার পর পয়েন্ট টাকা হয়ে আলাদা গেম ওয়ালেটে যোগ হয় (রেট মাঝে মাঝে কম-বেশি হয়)।", href: "/games", go: "গেম খেলুন" },
  { i: "📰", t: "মাইনিউজে", d: "পোস্ট দিন — কেউ দেখলে পয়েন্ট পাবেন। মেসেঞ্জারে রোজ কথা বললে মাস শেষে পুরো মাসের পয়েন্ট টাকা হয়ে গেম ওয়ালেটে জমা হয় (একটি দিন বাদ গেলে ওই মাসের টাকা পাবেন না)।", href: "/mynews", go: "মাইনিউজ" },
  { i: "🏪", t: "নিজের পণ্য বিক্রি", d: "অ্যাকাউন্ট → আমার পণ্য থেকে পণ্য যোগ করুন এবং আমার স্টোর সাজান।", href: "/account?tab=products", go: "আমার পণ্য" },
];

const STEPS = [
  ["১", "রেজিস্ট্রেশন / লগইন করুন", "আয়ের সবকিছু আপনার অ্যাকাউন্টের ওয়ালেটে জমা হয়।"],
  ["২", "উপরের যেকোনো উপায়ে কাজ শুরু করুন", "কেনাকাটা, শেয়ার, রেফার, গেম বা মাইনিউজ — যেটা সহজ লাগে।"],
  ["৩", "অ্যাকাউন্টে ব্যালেন্স দেখুন", "অ্যাকাউন্ট → ওভারভিউ ও গেম ওয়ালেটে হিসাব দেখা যায়।"],
  ["৪", "টাকা তুলুন", "অ্যাকাউন্ট → টাকা তুলুন থেকে bKash, Nagad বা Rocket নম্বরে অনুরোধ পাঠান। সর্বনিম্ন অঙ্ক ওই পেজেই লেখা থাকে। অ্যাডমিন যাচাই করে টাকা পাঠান।"],
];

export default function FirstVisitGuide() {
  const path = usePathname() || "/";
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const okBtn = useRef<HTMLButtonElement>(null);
  const skip = SKIP.some((r) => r.test(path));

  const close = useCallback(() => { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } setOpen(false); }, []);

  // প্রথমবার: একটু পরে নিজে খোলে (পেজ আগে দেখা যাক)
  useEffect(() => {
    if (skip) return;
    let seen = false;
    try { seen = localStorage.getItem(KEY) === "1"; } catch { /* স্টোরেজ বন্ধ থাকলে প্রতি সেশনে একবার */ seen = sessionStorage.getItem(KEY) === "1"; }
    if (seen) return;
    const t = setTimeout(() => { setStep(0); setOpen(true); try { localStorage.setItem(KEY, "1"); } catch { try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ } } }, 1400); // খোলার সময়ই "দেখা হয়েছে" লেখা — তাই স্বয়ংক্রিয়ভাবে শুধু একবারই আসে
    return () => clearTimeout(t);
  }, [skip]);

  // ফুটারের বাটন থেকে আবার খোলা
  useEffect(() => {
    const f = () => { setStep(0); setOpen(true); };
    window.addEventListener("ms:guide", f);
    return () => window.removeEventListener("ms:guide", f);
  }, []);

  // খোলা থাকলে: Esc বন্ধ, পেজ স্ক্রল বন্ধ, ফোকাস বাটনে
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); else if (e.key === "ArrowRight") setStep((s) => Math.min(2, s + 1)); else if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1)); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    okBtn.current?.focus();
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open, close]);

  if (!open) return null;
  const titles = ["👋 স্বাগতম! এখানে আপনি কী করতে পারেন", "💰 কীভাবে আয় করবেন", "🚀 শুরু করুন ও টাকা তুলুন"];

  return (
    <div className="ms-guide fixed inset-0 z-[300] grid place-items-end bg-black/70 backdrop-blur-sm sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="ms-guide-title" onClick={close}>
      <style>{`
        @keyframes msg-up{from{opacity:0;transform:translateY(24px) scale(.98)}to{opacity:1;transform:none}}
        @keyframes msg-in{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
        .ms-guide .g-panel{animation:msg-up .35s cubic-bezier(.2,.9,.3,1) both}
        .ms-guide .g-slide{animation:msg-in .28s ease-out both}
        html[data-motion="off"] .ms-guide .g-panel, html[data-motion="off"] .ms-guide .g-slide{animation:none}
        @media (prefers-reduced-motion: reduce){.ms-guide .g-panel,.ms-guide .g-slide{animation:none}}
      `}</style>
      <div className="g-panel card flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl" style={{ background: "rgba(14,14,26,.97)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 id="ms-guide-title" className="text-lg font-extrabold leading-snug"><span className="gold-text">{titles[step]}</span></h2>
            <div className="mt-2 flex gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-7 bg-[var(--gold)]" : "w-3 bg-white/20"}`} />)}</div>
          </div>
          <button type="button" onClick={close} aria-label="গাইড বন্ধ করুন" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-sm hover:bg-white/20">✕</button>
        </div>

        <div key={step} className="g-slide min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {step === 0 && (
            <>
              <p className="muted text-sm leading-6">My Shopings-এ কেনাকাটার পাশাপাশি আরও অনেক কিছু করা যায়। যেকোনোটায় ট্যাপ করলে সরাসরি ওই জায়গায় যাবেন।</p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {DO.map((x) => (
                  <Link key={x.t} href={x.href} onClick={close} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-[var(--gold)]/50 hover:bg-white/[0.08] active:scale-[0.98]">
                    <span className="text-2xl">{x.i}</span>
                    <b className="mt-1 block text-sm">{x.t}</b>
                    <span className="muted mt-0.5 block text-[11px] leading-4">{x.d}</span>
                  </Link>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <p className="muted text-sm leading-6">আয় করার উপায়গুলো নিচে। সবগুলোর টাকা আপনার ওয়ালেটে জমা হয়।</p>
              <ol className="mt-3 space-y-2.5">
                {EARN.map((x, n) => (
                  <li key={x.t} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--gold)]/15 text-xl">{x.i}</span>
                    <div className="min-w-0 flex-1">
                      <b className="text-sm">{n + 1}. {x.t}</b>
                      <p className="muted mt-0.5 text-[12px] leading-5">{x.d}</p>
                      <Link href={x.href} onClick={close} className="mt-1 inline-block text-[12px] font-bold text-[var(--gold)] underline">{x.go} →</Link>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}

          {step === 2 && (
            <>
              <ol className="space-y-2.5">
                {STEPS.map(([n, t, d]) => (
                  <li key={n} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--gold)] text-sm font-black text-[#2a1d00]">{n}</span>
                    <div className="min-w-0"><b className="text-sm">{t}</b><p className="muted mt-0.5 text-[12px] leading-5">{d}</p></div>
                  </li>
                ))}
              </ol>
              <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-[12px] leading-5 text-amber-100">⚠️ টাকা তোলার সময় নম্বর ভালো করে দেখে দিন — ভুল নম্বর দিলে টাকা হারিয়ে যেতে পারে। এই গাইড পরে দেখতে চাইলে ওয়েবসাইটের নিচে (ফুটারে) “📖 আয়ের গাইড” চাপুন।</p>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-white/10 px-5 py-3" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}>
          {step > 0 ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(step - 1)}>← আগের</button> : <button type="button" className="btn btn-ghost btn-sm" onClick={close}>এড়িয়ে যান</button>}
          <span className="flex-1" />
          {step < 2 ? (
            <button ref={okBtn} type="button" className="btn btn-gold" onClick={() => setStep(step + 1)}>পরের ধাপ →</button>
          ) : user ? (
            <button ref={okBtn} type="button" className="btn btn-gold" onClick={close}>✅ বুঝেছি, শুরু করি</button>
          ) : (
            <>
              <Link href="/login" onClick={close} className="btn btn-ghost btn-sm">লগইন</Link>
              <Link href="/register" onClick={close} className="btn btn-gold">রেজিস্ট্রেশন করুন</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
