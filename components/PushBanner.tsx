"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isIOS } from "@/lib/notify";
import { play } from "@/lib/mnSound";
import "./push-banner.css";

/**
 * 📩 অ্যাপের ভেতরের বড় "SMS-স্টাইল" নোটিফিকেশন ব্যানার।
 * অ্যাপ খোলা থাকলে ফোনের নোটিফিকেশন দেখানো হয় না (বিরক্তিকর) — তার বদলে ওপরে এই সুন্দর কার্ড নেমে আসে:
 * প্রেরকের ছবি/লোগো, নাম, মেসেজ, "এখন", ট্যাপে খোলে, ওপরে টানলে সরে যায়।
 * পুশ চলে না এমন ব্রাউজারেও চলে (NotifyCenter "ms:banner" ইভেন্ট পাঠায়)।
 */
type B = { kind: string; title: string; body: string; icon?: string; image?: string; url?: string; tag?: string; ts?: number };
const LOGO = "/notify/logo-192.png";
const KIND_ICON: Record<string, string> = { chat: "💬", offer: "🎁", warning: "⚠️", info: "🔔", test: "🔔" };
const KIND_NAME: Record<string, string> = { chat: "নতুন মেসেজ", offer: "অফার", warning: "সতর্কতা", info: "নোটিফিকেশন", test: "টেস্ট" };

export default function PushBanner() {
  const router = useRouter();
  const path = usePathname() || "/";
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  const [b, setB] = useState<B | null>(null);
  const [out, setOut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const y0 = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setOut(true);
    setTimeout(() => { setB(null); setOut(false); setDrag(0); }, 260);
  }, []);
  const arm = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(close, 7000); }, [close]);

  const show = useCallback((d: B) => {
    if (document.visibilityState !== "visible") return;
    if (d.kind === "call") return;                                  // কল-স্ক্রিন নিজেই দেখায়
    if (isIOS() && d.kind !== "info") return;                        // আইফোনে সিস্টেম নিজেই নোটিফিকেশন দেখায় — দুবার নয়
    const here = pathRef.current;
    if (d.kind === "chat" && d.url && here === d.url.split("?")[0]) return;   // এই চ্যাটেই আছেন
    if (d.kind === "info" && here.startsWith("/mynews/chat")) return;
    setOut(false); setDrag(0); setB(d); arm();
    try { play("notify"); } catch { /* ignore */ }
  }, [arm]);

  useEffect(() => {
    const onSw = (e: MessageEvent) => {
      const m = e.data;
      if (m?.type === "push" && m.data) show({ kind: m.data.kind || "info", title: m.data.title || "নতুন মেসেজ", body: m.data.body || "", icon: m.data.icon, image: m.data.image, url: m.data.url, tag: m.data.tag, ts: m.data.ts });
    };
    const onEv = (e: Event) => { const d = (e as CustomEvent<B>).detail; if (d) show(d); };
    navigator.serviceWorker?.addEventListener("message", onSw);
    window.addEventListener("ms:banner", onEv);
    return () => { navigator.serviceWorker?.removeEventListener("message", onSw); window.removeEventListener("ms:banner", onEv); if (timer.current) clearTimeout(timer.current); };
  }, [show]);

  if (!b) return null;
  const open = () => { const u = b.url || "/account?tab=messages"; close(); router.push(u); };
  const reply = (e: React.MouseEvent) => { e.stopPropagation(); const u = (b.url || "/") + ((b.url || "").includes("?") ? "&" : "?") + "reply=1"; close(); router.push(u); };

  return (
    <div className="pb-wrap" aria-live="assertive">
      <div
        className={`pb-card k-${b.kind} ${out ? "out" : ""}`} role="alert" tabIndex={0}
        style={drag ? { transform: `translateY(${Math.min(0, drag)}px)`, opacity: 1 + drag / 160 } : undefined}
        onClick={open} onKeyDown={(e) => { if (e.key === "Enter") open(); if (e.key === "Escape") close(); }}
        onMouseEnter={() => timer.current && clearTimeout(timer.current)} onMouseLeave={arm}
        onTouchStart={(e) => { y0.current = e.touches[0].clientY; if (timer.current) clearTimeout(timer.current); }}
        onTouchMove={(e) => { if (y0.current !== null) setDrag(e.touches[0].clientY - y0.current); }}
        onTouchEnd={() => { if (drag < -40) close(); else { setDrag(0); arm(); } y0.current = null; }}
      >
        <div className="pb-top">
          <span className="pb-app"><img src={LOGO} alt="" width={18} height={18} /> My Shopings · {KIND_NAME[b.kind] ?? "নোটিফিকেশন"}</span>
          <span className="pb-now">এখন</span>
        </div>
        <div className="pb-main">
          <span className="pb-av">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.icon || LOGO} alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).src = LOGO; }} />
            <i aria-hidden>{KIND_ICON[b.kind] ?? "🔔"}</i>
          </span>
          <div className="pb-text">
            <b>{b.title}</b>
            <p>{b.body}</p>
          </div>
        </div>
        {b.image && /* eslint-disable-next-line @next/next/no-img-element */ <img className="pb-img" src={b.image} alt="" />}
        <div className="pb-act">
          {b.kind === "chat" && <button type="button" className="pb-btn main" onClick={reply}>💬 রিপ্লাই</button>}
          <button type="button" className="pb-btn" onClick={(e) => { e.stopPropagation(); close(); }}>✕ বন্ধ</button>
        </div>
      </div>
    </div>
  );
}
