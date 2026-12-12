"use client";

import "./mobile-app.css";
import { useEffect, useState } from "react";
import { useAuth } from "./Providers";
import Logo from "./Logo";
import { getRefer } from "@/lib/client";
import { REFERRAL_BONUS } from "@/lib/product";
import { tk } from "@/lib/format";

/** একটাই ফর্মে লগইন / নতুন অ্যাকাউন্ট। নতুন অ্যাকাউন্টে নাম + মোবাইল + পাসওয়ার্ড (+ ঐচ্ছিক রেফার কোড) */
export default function AuthForm({ initial = "login", onDone }: { initial?: "login" | "register"; onDone?: () => void }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initial);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(""); // মোবাইল নম্বর অথবা ইমেইল — যেটাই দিন
  const [pw, setPw] = useState("");
  const [refer, setRefer] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // রেফার লিংক (/register?refer=U10001) থেকে এলে কোডটি নিজে বসে যায়
  useEffect(() => { const c = getRefer(); if (c) setRefer(c); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const id = phone.trim();
      if (mode === "login") await login(id, pw);
      else await register({ name: name.trim(), ...(id.includes("@") ? { email: id.toLowerCase() } : { phone: id }), password: pw, refer_code: refer.trim().toUpperCase() });
      onDone?.();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <div className="mb-5 flex flex-col items-center text-center">
        <Logo size={56} text={false} />
        <h1 className="mt-3 text-2xl font-extrabold"><span className="gold-text">My</span> <span className="grad-text">Shopings</span></h1>
        <p className="muted mt-1 text-sm">{mode === "login" ? "স্বাগতম! আপনার অ্যাকাউন্টে ঢুকুন" : "মাত্র ৩টি ঘরেই নতুন অ্যাকাউন্ট"}</p>
      </div>

      <form onSubmit={submit} className="card p-5 sm:p-6" style={{ borderRadius: 22 }}>
        <div className="glass mb-5 grid grid-cols-2 rounded-2xl p-1 text-sm font-semibold">
          {([["login", "লগইন"], ["register", "নতুন অ্যাকাউন্ট"]] as const).map(([k, l]) => (
            <button type="button" key={k} onClick={() => { setMode(k); setErr(""); }} className={`press rounded-xl py-2.5 transition ${mode === k ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-900/40" : "muted"}`}>{l}</button>
          ))}
        </div>

        {mode === "register" && (<>
          <label className="label">👤 আপনার নাম</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" placeholder="যেমন: রহিম উদ্দিন" />
        </>)}

        <label className="label mt-4">📱 মোবাইল নম্বর <span className="muted font-normal">অথবা</span> ইমেইল</label>
        <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="email" autoComplete="username" autoCapitalize="none" placeholder="01712345678  অথবা  name@gmail.com" maxLength={120} />

        <label className="label mt-4">🔒 পাসওয়ার্ড {mode === "register" && <span className="muted">(কমপক্ষে ৬ অক্ষর)</span>}</label>
        <div className="relative">
          <input className="input pr-16" type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={mode === "register" ? 6 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          <button type="button" onClick={() => setShow((s) => !s)} className="muted absolute right-3 top-1/2 -translate-y-1/2 px-1 text-xs font-semibold">{show ? "লুকান" : "দেখুন"}</button>
        </div>

        {mode === "register" && (<>
          <label className="label mt-4">🎁 রেফার কোড <span className="muted">(ঐচ্ছিক)</span></label>
          <input className="input uppercase" value={refer} onChange={(e) => setRefer(e.target.value)} placeholder="যেমন: U10005" maxLength={20} autoCapitalize="characters" autoComplete="off" />
          <p className="muted mt-1 text-xs">বন্ধুর কোড দিলে যিনি রেফার করেছেন তিনি {tk(REFERRAL_BONUS)} বোনাস পাবেন (যাচাইয়ের পর)।</p>
        </>)}

        {err && <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 p-2.5 text-sm text-[var(--red)]" role="alert">{err}</p>}
        <button className="btn btn-gold press mt-5 w-full !py-3 text-base" disabled={busy}>{busy ? "অপেক্ষা করুন…" : mode === "login" ? "লগইন" : "অ্যাকাউন্ট খুলুন"}</button>
        <p className="muted mt-3 text-center text-xs">{mode === "login" ? "🔐 পরপর ৫ বার ভুল পাসওয়ার্ড দিলে অ্যাকাউন্ট ব্লক হয়ে যাবে। অ্যাকাউন্ট নেই? উপরে \"নতুন অ্যাকাউন্ট\" চাপুন — মাত্র ৩টি ঘর।" : "নাম, মোবাইল/ইমেইল আর পাসওয়ার্ড — ব্যস, হয়ে গেল!"}</p>
      </form>
    </div>
  );
}
