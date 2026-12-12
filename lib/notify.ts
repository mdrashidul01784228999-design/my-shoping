import { api, post } from "./client";

/** মোবাইল/ডেস্কটপ পুশ নোটিফিকেশনের ব্রাউজার-দিকের কাজ: সার্ভিস ওয়ার্কার, অনুমতি, সাবস্ক্রাইব, অ্যাপ ব্যাজ */
const FLAG = "ms-push";

export const isIOS = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
export const isStandalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
export const pushSupported = () => typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const pushFlag = () => { try { return localStorage.getItem(FLAG) === "1"; } catch { return false; } };
const setFlag = (on: boolean) => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch { /* ঠিক আছে */ } };

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("timeout")), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !window.isSecureContext) return null;
  try { await navigator.serviceWorker.register("/sw.js", { scope: "/" }); return await withTimeout(navigator.serviceWorker.ready, 8000); } catch { return null; }
}

const key64 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const same = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && new Uint8Array(a).length === b.length && new Uint8Array(a).every((v, i) => v === b[i]);

export type PushState = "unsupported" | "denied" | "off" | "on";
export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  try { const reg = await navigator.serviceWorker.getRegistration(); return (await reg?.pushManager.getSubscription()) ? "on" : "off"; } catch { return "off"; }
}

/** ⚠️ ইউজারের ট্যাপ/ক্লিক হ্যান্ডলার থেকে ডাকুন (আইফোন অনুমতির জন্য এটা বাধ্যতামূলক) */
export async function enablePush(silent = false): Promise<{ ok: boolean; msg: string }> {
  if (!pushSupported()) return { ok: false, msg: isIOS() && !isStandalone() ? "আইফোনে নোটিফিকেশন পেতে: Safari-তে শেয়ার (⬆️) → “হোম স্ক্রিনে যোগ করুন” চাপুন, তারপর হোম স্ক্রিনের আইকন থেকে অ্যাপ খুলে আবার চালু করুন" : "এই ব্রাউজারে বা http সংযোগে পুশ নোটিফিকেশন চলে না (https ও নতুন Chrome/Safari লাগে)" };
  if (Notification.permission === "denied") return { ok: false, msg: "ব্রাউজারে এই সাইটের নোটিফিকেশন বন্ধ করা আছে — ঠিকানা বারের 🔒 আইকন থেকে “নোটিফিকেশন → অনুমতি” করুন" };
  if (Notification.permission !== "granted") {
    if (silent) return { ok: false, msg: "অনুমতি নেই" };
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return { ok: false, msg: "নোটিফিকেশনের অনুমতি দেওয়া হয়নি" };
  }
  const reg = await registerSW();
  if (!reg) return { ok: false, msg: "সার্ভিস ওয়ার্কার চালু হয়নি — পেজ রিফ্রেশ করে আবার চেষ্টা করুন" };
  let k = "";
  try { k = (await api<{ key: string }>("/push/key", { silent: true })).key; } catch { /* নিচে ধরা হবে */ }
  if (!k) return { ok: false, msg: "সার্ভারে পুশ কী পাওয়া যায়নি — ব্যাকএন্ডের PHP openssl এক্সটেনশন ও storage/app লেখার অনুমতি দেখুন" };
  try {
    const appKey = key64(k);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !same(sub.options.applicationServerKey, appKey)) { await sub.unsubscribe(); sub = null; }   // কী বদলালে নতুন করে
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey as unknown as BufferSource });
    const j = sub.toJSON();
    await post("/my/push/subscribe", { endpoint: j.endpoint, keys: j.keys }, { silent: true });
    setFlag(true);
    return { ok: true, msg: "নোটিফিকেশন চালু হয়েছে" };
  } catch (e) {
    return { ok: false, msg: `নোটিফিকেশন চালু করা যায়নি${(e as Error)?.message ? " (" + (e as Error).message.slice(0, 90) + ")" : ""}` };
  }
}

export async function disablePush(): Promise<void> {
  setFlag(false);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { const ep = sub.endpoint; await sub.unsubscribe(); await post("/my/push/unsubscribe", { endpoint: ep }, { silent: true }).catch(() => {}); }
  } catch { /* ঠিক আছে */ }
}

export const setBadge = (n: number) => { try { const nav = navigator as unknown as { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }; if (n > 0) nav.setAppBadge?.(n); else nav.clearAppBadge?.(); } catch { /* ঠিক আছে */ } };
