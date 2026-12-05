"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api, post, put } from "@/lib/client";
import { play, setSoundOn, soundOn, unlockSound } from "@/lib/mnSound";
import { toast } from "@/lib/toast";
import type { NewsPrefs } from "@/lib/mynews";

/** ছোট ৩D অন/অফ সুইচ */
function Switch({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} className="mn-set-row" onClick={() => onChange(!on)}>
      <span className="min-w-0 flex-1 text-left"><b className="block text-sm">{label}</b>{hint && <small className="mn-time block">{hint}</small>}</span>
      <span className={`mn-sw ${on ? "on" : ""}`}><i /></span>
    </button>
  );
}

/** ডিজাইন সেটিং (৩D/অ্যানিমেশন) সাইটের সাধারণ সেটিংয়ের সাথে একই জায়গায় (localStorage "ms-ui") সেভ হয় */
function readUi(): { fx3d: boolean; motion: boolean } {
  try { const j = JSON.parse(localStorage.getItem("ms-ui") ?? "{}"); return { fx3d: j.fx3d !== false, motion: j.motion !== false }; } catch { return { fx3d: true, motion: true }; }
}
function writeUi(p: Partial<{ fx3d: boolean; motion: boolean }>) {
  try {
    const cur = JSON.parse(localStorage.getItem("ms-ui") ?? "{}");
    const next = { ...cur, ...p };
    localStorage.setItem("ms-ui", JSON.stringify(next));
    const h = document.documentElement;
    if (p.fx3d !== undefined) h.dataset.fx = p.fx3d ? "on" : "off";
    if (p.motion !== undefined) h.dataset.motion = p.motion ? "on" : "off";
  } catch { /* ignore */ }
}

export default function SettingsPanel() {
  const { user, loading, refresh } = useAuth();
  const me = user ?? null;
  const [s, setS] = useState<NewsPrefs | null>(null);
  const [err, setErr] = useState("");
  const [snd, setSnd] = useState(true);
  const [ui, setUi] = useState({ fx3d: true, motion: true });
  const [busy, setBusy] = useState(false);

  useEffect(() => { setSnd(soundOn()); setUi(readUi()); }, []);
  useEffect(() => {
    if (!me) return;
    api<{ settings: NewsPrefs }>("/my/news/settings", { silent: true }).then((r) => setS(r.settings)).catch((e) => setErr((e as Error).message));
  }, [me]);

  /** সঙ্গে সঙ্গে দেখায় ও সেভ করে; ব্যর্থ হলে আগের অবস্থায় ফেরে */
  const set = async (p: Partial<NewsPrefs>) => {
    if (!s) return;
    const old = s;
    setS({ ...s, ...p });
    try { const r = await put<{ settings: NewsPrefs }>("/my/news/settings", p, { silent: true }); setS(r.settings); toast.success("সেভ হয়েছে"); }
    catch (e) { setS(old); toast.error((e as Error).message); }
  };

  const verify = async () => {
    setBusy(true);
    try { await post("/me/verify-request"); await refresh(); toast.success("ভেরিফাইড ব্যাজের আবেদন পাঠানো হয়েছে ✅"); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  if (!me) {
    return <div className="mn-feed">{loading ? <div className="mn-skel" /> : <div className="mn-empty"><span className="text-4xl">⚙️</span><p className="mt-2 font-bold">সেটিংস দেখতে লগইন করুন</p><Link href="/login?next=/mynews/settings" className="mn-btn mn-btn-gold mn-btn-sm mt-3">লগইন করুন</Link></div>}</div>;
  }

  return (
    <div className="mn-feed">
      <header className="mn-ph"><h1 className="text-xl font-extrabold">⚙️ মাইনিউজ সেটিংস</h1><p className="muted text-xs">সব পরিবর্তন সঙ্গে সঙ্গে সেভ হয়।</p></header>

      <section className="mn-set">
        <div className="flex items-center gap-3">
          <Avatar src={me.avatar} name={me.name} size={54} />
          <div className="min-w-0 flex-1"><b className="flex items-center gap-1.5 truncate text-lg">{me.name}{me.is_verified && <VerifiedBadge />}</b><span className="mn-time">আইডি: {me.id}</span></div>
          <Link href={`/mynews/u/${me.id}`} className="mn-btn mn-btn-sm">প্রোফাইল</Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {me.is_verified ? <span className="mn-chip">✅ ভেরিফাইড অ্যাকাউন্ট</span> : me.verify_requested ? <span className="mn-chip amber">⏳ ভেরিফাইড আবেদন যাচাই চলছে</span> : <button type="button" className="mn-btn mn-btn-gold mn-btn-sm" disabled={busy} onClick={verify}>✔️ ভেরিফাইড ব্যাজের আবেদন</button>}
          <Link href="/settings" className="mn-btn mn-btn-sm">👤 নাম, ছবি ও পাসওয়ার্ড</Link>
        </div>
      </section>

      {err && <p role="alert" className="mn-empty !text-[var(--red)]">⚠️ {err}</p>}
      {!s && !err && <div className="mn-skel" />}

      {s && (
        <>
          <section className="mn-set">
            <h2 className="mn-set-h">🔒 প্রাইভেসি ও মেসেজ</h2>
            <Switch on={s.show_active} onChange={(v) => set({ show_active: v })} label="অ্যাক্টিভ স্ট্যাটাস দেখান" hint="বন্ধ করলে অন্যরা আপনি অনলাইনে আছেন কি না বা শেষ কখন ছিলেন দেখবে না।" />
            <Switch on={s.show_typing} onChange={(v) => set({ show_typing: v })} label="“লিখছে…” দেখান" hint="চ্যাটে আপনি লিখলে অন্যজন লাইভ দেখতে পাবে।" />
            <Switch on={s.allow_messages !== "none"} onChange={(v) => set({ allow_messages: v ? "subs" : "none" })} label="মেসেজ নিন" hint="বন্ধ করলে কেউ আপনাকে নতুন মেসেজ পাঠাতে পারবে না (আগের মেসেজ থাকবে)। মেসেজ পাঠাতে হলে সাবস্ক্রাইব সম্পর্ক লাগে।" />
          </section>

          <section className="mn-set">
            <h2 className="mn-set-h">🔔 নোটিফিকেশন</h2>
            <Switch on={s.notify_posts} onChange={(v) => set({ notify_posts: v })} label="সাবস্ক্রাইব করা লেখকের নতুন পোস্ট" />
            <Switch on={s.notify_activity} onChange={(v) => set({ notify_activity: v })} label="কমেন্ট, রিপ্লাই, শেয়ার ও নতুন সাবস্ক্রাইবার" />
          </section>
        </>
      )}

      <section className="mn-set">
        <h2 className="mn-set-h">🎛️ সাউন্ড ও ডিজাইন (এই ডিভাইসে)</h2>
        <Switch on={snd} onChange={(v) => { setSoundOn(v); setSnd(v); if (v) { unlockSound(); play("notify"); } }} label="সাউন্ড ও ভাইব্রেশন" hint="মেসেজ, নোটিফিকেশন, রিঅ্যাকশনের আওয়াজ।" />
        <Switch on={ui.fx3d} onChange={(v) => { writeUi({ fx3d: v }); setUi((u) => ({ ...u, fx3d: v })); }} label="৩D ইফেক্ট" hint="ফোন স্লো লাগলে বন্ধ করুন।" />
        <Switch on={ui.motion} onChange={(v) => { writeUi({ motion: v }); setUi((u) => ({ ...u, motion: v })); }} label="অ্যানিমেশন" />
        {snd && <button type="button" className="mn-btn mn-btn-sm mt-2" onClick={() => { unlockSound(); play("recv"); }}>🔊 সাউন্ড টেস্ট</button>}
      </section>

      <section className="mn-set">
        <h2 className="mn-set-h">💰 মেসেঞ্জার থেকে আয়ের নিয়ম</h2>
        <ul className="mn-rules">
          <li>মেসেজ পাঠালে পয়েন্ট পাবেন (দিনে ও একজনের সাথে সীমা আছে)।</li>
          <li>যে দিনে যথেষ্ট পয়েন্ট হয়, সেটি “কথা বলা দিন”।</li>
          <li><b>প্রতিদিন কথা বললে</b> মাস শেষে পুরো মাসের পয়েন্ট টাকা হয়ে গেম ওয়ালেটে জমা হয়।</li>
          <li><b>একটি দিন বাদ গেলে</b> সেই মাসের টাকা পাবেন না — তাই রোজ অন্তত একটু কথা বলুন।</li>
        </ul>
        <Link href="/mynews?v=earn" className="mn-btn mn-btn-gold mn-btn-sm mt-3">📅 আমার ক্যালেন্ডার ও আয় দেখুন</Link>
      </section>

      <Link href="/" className="mn-btn mn-btn-sm justify-self-center">🛍️ মূল সাইটে ফিরুন</Link>
    </div>
  );
}
