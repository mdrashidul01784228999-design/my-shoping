"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./Providers";
import { api } from "@/lib/client";
import { toast } from "@/lib/toast";
import { setUnread, getUnread } from "@/lib/unreadStore";
import { enablePush, isIOS, isStandalone, pushFlag, pushSupported, registerSW, setBadge } from "@/lib/notify";

/**
 * 🔔 নোটিফিকেশন কেন্দ্র (একবারই চলে, layout এ বসানো):
 *  ১) সাইটের মেসেজ + চ্যাটের না-পড়া সংখ্যা এক জায়গা থেকে গোনে (হেডার/ট্যাব/হোম ব্যানার/অ্যাপ আইকন সব এখান থেকে)
 *  ২) অ্যাপ আইকনের গায়ে সংখ্যা (ব্যাজ) বসায় — ফোনে হোম স্ক্রিনে যোগ করা অ্যাপে
 *  ৩) পুশ চালু না থাকলেও, অ্যাপ ব্যাকগ্রাউন্ডে থাকলে নতুন মেসেজে নোটিফিকেশন দেখায়
 *  ৪) প্রথমে একবার ভদ্রভাবে জিজ্ঞেস করে "মোবাইল নোটিফিকেশন চালু করবেন?"
 */
const ASK = "ms-push-ask";
const bn = (n: number) => n.toLocaleString("bn-BD");
const NO_PROMPT = [/^\/real_shop/, /^\/admin/, /^\/games\//, /^\/lp\//, /^\/login/, /^\/register/, /^\/mynews\/chat/];

export default function NotifyCenter() {
  const { user } = useAuth();
  const uid = user?.id;
  const path = usePathname() || "/";
  const prev = useRef<number | null>(null);
  const [card, setCard] = useState<"" | "enable" | "ios">("");
  const [busy, setBusy] = useState(false);

  /** ব্যাকগ্রাউন্ডে পুশ না থাকলে নিজে থেকে নোটিফিকেশন (সার্ভিস ওয়ার্কারের মাধ্যমে) */
  const localNotify = useCallback(async (total: number, add: number) => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted" || document.visibilityState === "visible" || pushFlag()) return;
    const { site, chat } = getUnread();
    const body = [site > 0 ? `মেসেজ ও অফার ${bn(site)}টি` : "", chat > 0 ? `চ্যাট ${bn(chat)}টি` : ""].filter(Boolean).join(" · ");
    const opt: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = { body: `${body} — আপনার মোট ${bn(total)}টি নতুন মেসেজ`, icon: "/icon-192.png", badge: "/icon-192.png", tag: "ms-unread", renotify: true, vibrate: [120, 60, 120], data: { url: chat > 0 && site === 0 ? "/mynews/chat" : "/account?tab=messages" } };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(add === 1 ? "📩 নতুন মেসেজ এসেছে" : `📩 ${bn(add)}টি নতুন মেসেজ`, opt);
    } catch { /* ঠিক আছে */ }
  }, []);

  /* ১ + ২ + ৩) গণনা */
  useEffect(() => {
    if (!uid) { setUnread({ site: 0, chat: 0 }); prev.current = null; setBadge(0); return; }
    let dead = false, running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const [a, b] = await Promise.all([
          api<{ unread: number }>("/my/messages/unread", { silent: true }).catch(() => null),
          api<{ unread: number }>("/my/chat/unread", { silent: true }).catch(() => null),
        ]);
        if (dead || (!a && !b)) return;
        const cur = getUnread();
        const site = a ? a.unread : cur.site, chat = b ? b.unread : cur.chat, total = site + chat;
        setUnread({ site, chat });
        setBadge(total);
        if (prev.current !== null && total > prev.current) void localNotify(total, total - prev.current);
        prev.current = total;
      } finally { running = false; }
    };
    void load();
    // পুশ চালু থাকলে ব্যাকগ্রাউন্ডে গুনতে হয় না (ব্যাটারি বাঁচে); না থাকলে ধীরে (ব্রাউজার নিজেই ধীর করে)
    const t = setInterval(() => { if (document.visibilityState === "visible" || !pushFlag()) void load(); }, 8000);
    const now = () => void load();
    const onMsg = (e: MessageEvent) => { const d = e.data; if (d?.type === "push") void load(); else if (d?.type === "resub") void enablePush(true); else if (d?.type === "nav" && d.url) window.location.assign(d.url); };
    document.addEventListener("visibilitychange", now);
    window.addEventListener("ms-messages", now);
    window.addEventListener("mn:unread", now);
    window.addEventListener("focus", now);
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => {
      dead = true; clearInterval(t);
      document.removeEventListener("visibilitychange", now); window.removeEventListener("ms-messages", now);
      window.removeEventListener("mn:unread", now); window.removeEventListener("focus", now);
      navigator.serviceWorker?.removeEventListener("message", onMsg);
    };
  }, [uid, localNotify]);

  /* সার্ভিস ওয়ার্কার: অনুমতি আগে দেওয়া থাকলে চুপচাপ নিবন্ধন ঠিক রাখে (নতুন ডিভাইস/কী বদল হলেও) */
  useEffect(() => {
    if (!uid || !pushSupported() || Notification.permission !== "granted") return;
    void registerSW().then(() => enablePush(true));
  }, [uid]);

  /* ৪) প্রথমবার জিজ্ঞাসা */
  useEffect(() => {
    if (!uid || NO_PROMPT.some((r) => r.test(path))) { setCard(""); return; }
    let at = 0; try { at = Number(localStorage.getItem(ASK) || 0); } catch { /* ঠিক আছে */ }
    const days = (Date.now() - at) / 86400000;
    const t = setTimeout(() => {
      if (pushSupported()) { if (Notification.permission === "default" && days > 7) setCard("enable"); }
      else if (isIOS() && !isStandalone() && days > 14) setCard("ios");
    }, 9000);
    return () => clearTimeout(t);
  }, [uid, path]);

  const later = () => { try { localStorage.setItem(ASK, String(Date.now())); } catch { /* ঠিক আছে */ } setCard(""); };
  const turnOn = async () => {
    setBusy(true);
    const r = await enablePush();
    setBusy(false);
    if (r.ok) { toast.success("🔔 নোটিফিকেশন চালু হয়েছে — নতুন মেসেজ ফোনেই দেখতে পাবেন"); setCard(""); }
    else { toast.error(r.msg); later(); }
  };

  if (!card) return null;
  return (
    <div role="dialog" aria-label="নোটিফিকেশন চালু করুন" className="card fixed inset-x-3 z-[90] p-4 shadow-2xl md:left-auto md:right-4 md:max-w-sm" style={{ bottom: "calc(4.8rem + env(safe-area-inset-bottom, 0px))", background: "rgba(16,16,28,.97)" }}>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--gold)]/15 text-2xl" aria-hidden>🔔</span>
        <div className="min-w-0 flex-1">
          <b className="block text-sm">{card === "enable" ? "মোবাইল নোটিফিকেশন চালু করবেন?" : "আইফোনে নোটিফিকেশন পেতে"}</b>
          <p className="muted mt-0.5 text-[12px] leading-5">
            {card === "enable"
              ? "নতুন মেসেজ, অফার, অর্ডার ও চ্যাট — অ্যাপ বন্ধ থাকলেও ফোনের স্ক্রিনে দেখতে পাবেন, আর অ্যাপের ওপরে কয়টা মেসেজ এসেছে সেই সংখ্যাও দেখাবে।"
              : "Safari-তে নিচের শেয়ার (⬆️) বাটন চাপুন → “হোম স্ক্রিনে যোগ করুন” → তারপর হোম স্ক্রিনের আইকন থেকে অ্যাপ খুলে এখানে নোটিফিকেশন চালু করুন।"}
          </p>
        </div>
        <button type="button" onClick={later} aria-label="বন্ধ করুন" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs hover:bg-white/20">✕</button>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={later}>পরে</button>
        {card === "enable" && <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={turnOn}>{busy ? "চালু হচ্ছে…" : "🔔 চালু করুন"}</button>}
      </div>
    </div>
  );
}
