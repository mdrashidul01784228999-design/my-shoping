"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { post } from "@/lib/client";
import { play, setSoundOn, soundOn, unlockSound } from "@/lib/mnSound";
import { toast } from "@/lib/toast";
import { bn, type MnView } from "@/lib/mynews";
import { useUnread } from "./useUnread";

const TABS: { v: MnView; i: string; l: string }[] = [
  { v: "all", i: "🏠", l: "হোম" },
  { v: "subs", i: "🔔", l: "সাবস্ক্রাইব" },
  { v: "mine", i: "👤", l: "আমার পোস্ট" },
  { v: "earn", i: "💰", l: "আয়" },
];

/** URL এর ?v= অনুযায়ী কোন ট্যাব চালু — useSearchParams তাই Suspense এর ভেতরে */
function Tabs({ bottom }: { bottom?: boolean }) {
  const sp = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const raw = sp.get("v");
  const cur: MnView | null = path === "/mynews" ? (raw === "subs" || raw === "mine" || raw === "earn" ? raw : "all") : null;
  const href = (v: MnView) => (v === "all" ? "/mynews" : `/mynews?v=${v}`);
  const compose = () => {
    if (path === "/mynews") window.dispatchEvent(new Event("mn:compose"));
    else router.push("/mynews?compose=1");
  };

  if (!bottom) {
    return (
      <nav className="mn-tabs" aria-label="মাইনিউজ মেনু">
        {TABS.map((t) => (
          <Link key={t.v} href={href(t.v)} className={`mn-tab ${cur === t.v ? "on" : ""}`} aria-current={cur === t.v ? "page" : undefined}><span>{t.i}</span>{t.l}</Link>
        ))}
        <button type="button" className="mn-tab mn-tab-new" onClick={compose}><span>✍️</span>নতুন পোস্ট</button>
      </nav>
    );
  }
  return (
    <nav className="mn-bottom" aria-label="মাইনিউজ নিচের মেনু">
      {[TABS[0], TABS[1]].map((t) => (
        <Link key={t.v} href={href(t.v)} className={`mn-bt ${cur === t.v ? "on" : ""}`} aria-current={cur === t.v ? "page" : undefined}><span className="mn-bt-i">{t.i}</span><small>{t.l}</small></Link>
      ))}
      <button type="button" className="mn-fab" onClick={compose} aria-label="নতুন পোস্ট"><span>＋</span></button>
      {[TABS[2], TABS[3]].map((t) => (
        <Link key={t.v} href={href(t.v)} className={`mn-bt ${cur === t.v ? "on" : ""}`} aria-current={cur === t.v ? "page" : undefined}><span className="mn-bt-i">{t.i}</span><small>{t.l}</small></Link>
      ))}
    </nav>
  );
}

/** মাইনিউজের পুরো অ্যাপ-শেল: ৩D ব্যাকগ্রাউন্ড, ছোট হেডার (শুধু মাইনিউজের অপশন), মোবাইলে নিচের ট্যাব বার */
export default function MnShell({ children }: { children: React.ReactNode }) {
  const { user, logout, refresh } = useAuth();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const me = user ?? null;
  const path = usePathname();
  const inRoom = /^\/mynews\/chat\/[^/]+/.test(path ?? "");
  const chatMode = /^\/mynews\/chat(\/|$)/.test(path ?? ""); // মেসেঞ্জার: পুরো স্ক্রিন, টপ বার ফিক্সড, পেজ স্ক্রল বন্ধ
  const unread = useUnread(!!me, inRoom);
  const [snd, setSnd] = useState(true);

  // সাউন্ড: সেভ করা পছন্দ + প্রথম ট্যাপে অডিও "আনলক"; অ্যাপের মতো টানলে-রিফ্রেশ/ব্যাউন্স বন্ধ
  useEffect(() => {
    const sync = () => setSnd(soundOn());
    sync();
    const u = () => unlockSound();
    window.addEventListener("pointerdown", u, { once: true });
    window.addEventListener("mn:sound", sync);
    const root = document.documentElement, prev = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "none";
    return () => { window.removeEventListener("pointerdown", u); window.removeEventListener("mn:sound", sync); root.style.overscrollBehaviorY = prev; };
  }, []);
  // মেসেঞ্জারে পুরো স্ক্রিন: পেজ স্ক্রল বন্ধ + কিবোর্ড খুললেও উচ্চতা ঠিক (visualViewport) — শুধু চ্যাটের ভেতরের অংশ স্ক্রল হয়
  useEffect(() => {
    if (!chatMode) return;
    const root = document.documentElement, vv = window.visualViewport;
    root.classList.add("mn-noscroll");
    const set = () => {
      root.style.setProperty("--mn-vvh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
      if (vv && vv.offsetTop > 0) window.scrollTo(0, 0);
    };
    set();
    vv?.addEventListener("resize", set); vv?.addEventListener("scroll", set); window.addEventListener("resize", set);
    return () => {
      vv?.removeEventListener("resize", set); vv?.removeEventListener("scroll", set); window.removeEventListener("resize", set);
      root.classList.remove("mn-noscroll"); root.style.removeProperty("--mn-vvh");
    };
  }, [chatMode]);
  const toggleSound = () => { const v = !snd; setSoundOn(v); setSnd(v); if (v) { unlockSound(); play("notify"); } };

  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [menu]);

  const verify = async () => {
    setBusy(true);
    try { await post("/me/verify-request"); await refresh(); toast.success("ভেরিফাইড ব্যাজের আবেদন পাঠানো হয়েছে ✅ — অ্যাডমিন যাচাই করে অনুমোদন দেবেন"); setMenu(false); }
    catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  return (
    <div className={`mn-app ${inRoom ? "mn-room" : ""} ${chatMode ? "mn-chatmode" : ""}`}>
      <div className="mn-bg" aria-hidden><i className="o1" /><i className="o2" /><i className="o3" /><i className="grid" /></div>

      <header className="mn-top">
        <Link href="/mynews" className="mn-logo" aria-label="মাইনিউজ হোম"><span className="mn-logo-ic">📰</span><b>মাই<em>নিউজ</em></b></Link>
        <span className="mn-livebadge" title="সব সংখ্যা রিয়েলটাইমে আপডেট হয়"><i />লাইভ</span>
        <Suspense fallback={<nav className="mn-tabs" />}><Tabs /></Suspense>
        <div className="mn-topr">
          <button type="button" className="mn-hbtn" onClick={toggleSound} aria-pressed={snd} aria-label={snd ? "সাউন্ড বন্ধ করুন" : "সাউন্ড চালু করুন"} title={snd ? "সাউন্ড চালু" : "সাউন্ড বন্ধ"}>{snd ? "🔔" : "🔕"}</button>
          <Link href="/mynews/chat" className="mn-hbtn" aria-label={unread ? `${unread}টি নতুন মেসেজ` : "মেসেজ"}>💬{unread > 0 && <span className="mn-badge mn-hbadge">{unread > 99 ? "৯৯+" : bn(unread)}</span>}</Link>
          {me ? (
            <button type="button" className="mn-avbtn" aria-label="আমার মেনু" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}><Avatar src={me.avatar} name={me.name} size={36} /></button>
          ) : (
            <Link href="/login?next=/mynews" className="mn-btn mn-btn-gold mn-btn-sm">লগইন</Link>
          )}
        </div>
      </header>

      <main className="mn-main">{children}</main>
      {!chatMode && <Suspense fallback={null}><Tabs bottom /></Suspense>}

      {menu && me && (
        <div className="mn-modal" role="dialog" aria-modal="true" aria-label="আমার মেনু" onClick={() => setMenu(false)}>
          <div className="mn-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mn-grab" aria-hidden />
            <div className="mn-menu-me">
              <Avatar src={me.avatar} name={me.name} size={56} />
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold">{me.name} {me.is_verified && <VerifiedBadge />}</p>
                <p className="mn-time">আইডি: {me.id}</p>
              </div>
            </div>
            <div className="mn-menu-list">
              <Link href="/mynews/chat" onClick={() => setMenu(false)} className="mn-menu-it">💬 মেসেজ{unread > 0 ? ` (${bn(unread)} নতুন)` : ""}</Link>
              <Link href={`/mynews/u/${me.id}`} onClick={() => setMenu(false)} className="mn-menu-it">👤 আমার প্রোফাইল ও সাবস্ক্রাইবার</Link>
              <Link href="/mynews?v=earn" onClick={() => setMenu(false)} className="mn-menu-it">💰 আমার আয় ও ওয়ালেট</Link>
              <Link href="/mynews/settings" onClick={() => setMenu(false)} className="mn-menu-it">⚙️ সেটিংস</Link>
              {!me.is_verified && (
                me.verify_requested
                  ? <p className="mn-menu-it !opacity-70">⏳ ভেরিফাইড ব্যাজের আবেদন যাচাই চলছে</p>
                  : <button type="button" className="mn-menu-it text-left" disabled={busy} onClick={verify}>✔️ ভেরিফাইড ব্যাজের জন্য আবেদন করুন</button>
              )}
              {me.is_verified && <p className="mn-menu-it !opacity-80">✅ আপনার অ্যাকাউন্ট ভেরিফাইড</p>}
              {me.role === "admin" && <Link href="/admin" className="mn-menu-it">🛡️ অ্যাডমিন প্যানেল</Link>}
              <Link href="/" className="mn-menu-it">🛍️ মূল সাইটে যান</Link>
              <button type="button" className="mn-menu-it text-left !text-[var(--red)]" onClick={async () => { setMenu(false); await logout(); }}>🚪 লগআউট</button>
            </div>
            <button type="button" className="mn-btn mn-btn-sm mt-3 w-full" onClick={() => setMenu(false)}>বন্ধ করুন</button>
          </div>
        </div>
      )}
    </div>
  );
}
