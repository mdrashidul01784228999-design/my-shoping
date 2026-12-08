import { toast } from "./toast";

/** ব্রাউজার-সাইড API হেল্পার (লগইন টোকেনসহ) */
export const API = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");
export const TOKEN_KEY = "ms-token";

export const getToken = (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t: string | null) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } };

export class ApiError extends Error {
  status: number;
  detail?: string; // কেন ফেইল করল — টোস্টের "বিস্তারিত" এ দেখায়
  constructor(message: string, status: number, detail?: string) { super(message); this.status = status; this.detail = detail; }
}

/** silent: true দিলে এরর হলেও টোস্ট দেখায় না (ব্যাকগ্রাউন্ডে নিজে নিজে রিফ্রেশ হওয়া ডেটার জন্য) */
export type ApiOpts = { silent?: boolean };
type ApiInit = RequestInit & ApiOpts;

/** সার্ভারের উত্তর থেকে বাংলা বার্তা + টেকনিক্যাল বিবরণ বানায় */
const parseFailure = async (res: Response, method: string, url: string, hadToken: boolean) => {
  const raw = await res.text().catch(() => "");
  let j: any = null;
  try { j = JSON.parse(raw); } catch { /* HTML বা খালি উত্তর */ }

  let message: string;
  if (res.status === 429) message = "অনেকবার চেষ্টা করা হয়েছে — এক মিনিট পরে আবার চেষ্টা করুন";
  else if (res.status === 401 && hadToken) message = "লগইনের মেয়াদ শেষ — আবার লগইন করুন";
  else if (j?.errors) { const first = Object.values(j.errors as Record<string, string[]>)[0]; message = String(first?.[0] ?? j.message ?? res.status); }
  else if (res.status >= 500) message = `সার্ভারে সমস্যা হয়েছে (${res.status})${j?.message ? ": " + String(j.message).slice(0, 140) : ""}`;
  else message = String(j?.message || `সার্ভার ত্রুটি (${res.status})`);

  // সাধারণ ভুল ইনপুট (422) ও বেশি চেষ্টা (429) এ বিস্তারিত দরকার নেই; বাকিগুলোতে কারণ দেখাই
  let detail: string | undefined;
  if (res.status !== 422 && res.status !== 429) {
    const lines = [`অনুরোধ: ${method} ${url}`, `স্ট্যাটাস: ${res.status} ${res.statusText}`.trim()];
    if (j?.message) lines.push(`সার্ভারের বার্তা: ${j.message}`);
    if (j?.exception) lines.push(`এক্সেপশন: ${j.exception}`);            // APP_DEBUG=true হলে Laravel দেয়
    if (j?.file) lines.push(`ফাইল: ${j.file}${j.line ? ":" + j.line : ""}`);
    if (!j && raw) lines.push(`উত্তর (শুরুর অংশ): ${raw.replace(/\s+/g, " ").slice(0, 400)}`);
    if (res.status === 404 && !j) lines.push("টিপ: API লিংক ভুল হতে পারে — frontend/.env.local এর NEXT_PUBLIC_API_BASE দেখুন (শেষে /api দেবেন না)");
    if (res.status >= 500 && !j?.exception) lines.push("টিপ: .env এ APP_DEBUG=true দিলে এখানে এক্সেপশন ও লাইন নম্বর দেখা যাবে; না হলে storage/logs/laravel.log দেখুন");
    detail = lines.join("\n");
  }
  return { message, detail };
};

export async function api<T = any>(path: string, init: ApiInit = {}): Promise<T> {
  const { silent, ...opts } = init;
  const token = getToken();
  const isForm = opts.body instanceof FormData;
  const method = (opts.method ?? "GET").toUpperCase();
  const url = `${API}/api${path}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), isForm ? 90000 : 30000); // সার্ভার সাড়া না দিলে চিরকাল ঘুরবে না

  const fail = (err: ApiError): never => {
    if (!silent) { toast.error(err.message, err.detail); console.warn("[API এরর]", err.message, "\n" + (err.detail ?? "")); }
    throw err;
  };

  let res: Response;
  try {
    res = await fetch(url, {
      ...opts,
      cache: "no-store",
      signal: ctl.signal,
      headers: {
        Accept: "application/json",
        ...(opts.body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.headers as Record<string, string> | undefined),
      },
    });
  } catch (e) {
    const timeout = (e as Error)?.name === "AbortError";
    return fail(new ApiError(
      timeout ? "সার্ভার সাড়া দিচ্ছে না (৩০ সেকেন্ড পার) — একটু পরে আবার চেষ্টা করুন" : "সার্ভারের সাথে যোগাযোগ হচ্ছে না — ইন্টারনেট ও Laravel সার্ভার চালু আছে কিনা দেখুন",
      0,
      [`অনুরোধ: ${method} ${url}`, `কারণ: ${timeout ? "সময় শেষ (timeout)" : (e as Error)?.message || "নেটওয়ার্ক এরর"}`, `ব্যবহৃত API_BASE: ${API}`,
        "সম্ভাব্য কারণ: ১) php artisan serve চালু নেই ২) .env.local এর NEXT_PUBLIC_API_BASE ভুল ৩) CORS (backend/config/cors.php কপি করে php artisan config:clear) ৪) .env.local বদলানোর পর npm run dev আবার চালানো হয়নি"].join("\n"),
    ));
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 && token) { setToken(null); window.dispatchEvent(new Event("ms-unauth")); }
  if (!res.ok) {
    const { message, detail } = await parseFailure(res, method, url, !!token);
    return fail(new ApiError(message, res.status, detail));
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const post = <T = any>(path: string, body?: unknown, o?: ApiOpts) => api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body), ...o });
export const put = <T = any>(path: string, body?: unknown, o?: ApiOpts) => api<T>(path, { method: "PUT", body: JSON.stringify(body ?? {}), ...o });
export const del = <T = any>(path: string, o?: ApiOpts) => api<T>(path, { method: "DELETE", ...o });

/** মোবাইলের ছবি অনেক বড় (৪–১২ MB) — আপলোডের আগে ব্রাউজারেই ছোট করে (সর্বোচ্চ ১৬০০px, JPEG) যাতে সার্ভারের সীমা পার না হয় */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  if (file.size < 600 * 1024 && /jpe?g|webp/.test(file.type)) return file; // আগে থেকেই ছোট
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("ছবি পড়া যায়নি")); i.src = url; });
    URL.revokeObjectURL(url);
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext("2d"); if (!ctx) return file;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); // PNG-র স্বচ্ছ অংশ সাদা হবে
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
    if (!blob || (scale === 1 && blob.size >= file.size)) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}

/** অ্যাডমিন ছবি আপলোড → ছবির পূর্ণ লিংক (/api/admin/upload) */
export async function uploadImage(file: File, path = "/admin/upload"): Promise<string> {
  const fd = new FormData();
  fd.append("file", await compressImage(file));
  return (await api<{ url: string }>(path, { method: "POST", body: fd })).url;
}

/** মেসেঞ্জারের ভয়েস মেসেজ আপলোড → ফাইলের লিংক (/api/my/voice) */
export async function uploadVoice(blob: Blob, mime: string): Promise<string> {
  const ext = /webm/i.test(mime) ? "webm" : /ogg/i.test(mime) ? "ogg" : /mpeg/i.test(mime) ? "mp3" : /wav/i.test(mime) ? "wav" : "m4a";
  const fd = new FormData();
  fd.append("file", new File([blob], `voice.${ext}`, { type: mime.split(";")[0] || "audio/webm" }));
  return (await api<{ url: string }>("/my/voice", { method: "POST", body: fd })).url;
}

/* ---------- শেয়ার লিংক (ref): লিংকে ?ref=U10001 থাকলে ৩০ দিন মনে রাখে, অর্ডারের সময় পাঠায় ---------- */
const REF_KEY = "ms-ref";
export const saveRef = (code: string) => { try { if (/^U\d{3,}$/i.test(code)) localStorage.setItem(REF_KEY, JSON.stringify({ c: code.toUpperCase(), t: Date.now() })); } catch { /* ignore */ } };
export const getRef = (): string | undefined => {
  try { const j = JSON.parse(localStorage.getItem(REF_KEY) || "null"); if (j?.c && Date.now() - j.t < 30 * 864e5) return j.c as string; } catch { /* ignore */ }
  return undefined;
};


/* ---------- ডিভাইস আইডি: এই ব্রাউজারের র‍্যান্ডম কোড (রেফার ফেক-চেক/ডিভাইস যাচাইয়ের জন্য লগইন-রেজিস্টারে যায়) ---------- */
const DEVICE_KEY = "ms-device";
export const getDeviceId = (): string => {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id || id.length < 8) {
      id = (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`).replace(/[^\w-]/g, "").slice(0, 64);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch { return ""; } // ব্রাউজার স্টোরেজ বন্ধ থাকলে খালি — ব্যাকএন্ড এটা ঐচ্ছিক ধরে
};

/* ---------- রেফার কোড (?refer=U10005): ৩০ দিন মনে রাখে, রেজিস্ট্রেশনে বোনাসের জন্য পাঠায় ---------- */
const REFER_KEY = "ms-refer";
export const saveRefer = (code: string) => { try { if (/^U\d{3,}$/i.test(code.trim())) localStorage.setItem(REFER_KEY, JSON.stringify({ c: code.trim().toUpperCase(), t: Date.now() })); } catch { /* ignore */ } };
export const getRefer = (): string | undefined => {
  try { const j = JSON.parse(localStorage.getItem(REFER_KEY) || "null"); if (j?.c && Date.now() - j.t < 30 * 864e5) return j.c as string; } catch { /* ignore */ }
  return undefined;
};
