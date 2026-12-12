/**
 * সার্ভারের ছবির লিংক ঠিক করে (3D মল, কার্ট, জুম — সব জায়গার জন্য):
 *   /storage/products/x.jpg                 → {API}/api/media/products/x.jpg
 *   http://localhost:8000/storage/...       → {API}/api/media/...   (ভুল/লোকাল হোস্ট)
 *   http://api-host/storage/products/x.jpg  → https://api-host/api/media/...
 *   products/x.jpg                          → {API}/api/media/products/x.jpg
 * কেন /api/media: ওই রুট CORS হেডারসহ ছবি দেয় — তাই WebGL (3D টেক্সচার) এ লোড হয় এবং storage:link না থাকলেও চলে।
 * অন্য সাইটের ছবি (Unsplash, CDN ইত্যাদি) যেমন আছে তেমনই থাকে। শুধু https সাইটে http লিংক https করা হয় (নইলে ব্রাউজার ব্লক করে)।
 */
const LOCAL = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})$/i;
const bare = (h: string) => h.replace(/^www\./i, "").toLowerCase();

export function mediaSrc(input: unknown, base?: string): string {
  if (typeof input !== "string") return "";
  const v = input.trim();
  if (!v) return "";
  if (/^(data:|blob:)/i.test(v)) return v;

  const B = (base ?? process.env.NEXT_PUBLIC_API_BASE ?? "").trim().replace(/\/$/, "");
  const media = (rest: string, origin = B) => `${origin}/api/media/${rest.replace(/^\/+/, "")}`;
  const https = typeof window !== "undefined" && window.location.protocol === "https:";
  const fix = (u: string) => (https ? u.replace(/^http:\/\//i, "https://") : u);

  // ১) relative: /storage/x, storage/x, products/x.jpg, /api/media/x
  let m = v.match(/^\/?(?:public\/)?storage\/(.+)$/i); // /storage/x, /public/storage/x
  if (m) return media(m[1]);
  m = v.match(/^\/?(products\/[A-Za-z0-9._\-\/]+\.(?:jpe?g|png|webp|gif))$/i);
  if (m) return media(m[1]);
  if (v.startsWith("/api/media/")) return `${B}${v}`;
  m = v.match(/^\/?public\/api\/media\/(.+)$/i);
  if (m) return media(m[1]);

  // ২) absolute / protocol-relative
  let url: URL;
  try { url = new URL(v.startsWith("//") ? "https:" + v : v); } catch { return v; }
  const host = url.hostname;
  const apiHost = (() => { try { return B ? bare(new URL(B).hostname) : ""; } catch { return ""; } })();
  const h = bare(host);
  // আমাদের API-র হোস্ট: লোকাল/প্রাইভেট আইপি, একই হোস্ট, বা সাবডোমেইন-সম্পর্ক (myshopings.com ↔ api.myshopings.com)
  // আমাদের আপলোড ফোল্ডারের পথ (/storage/products|avatars|… ) হলে হোস্ট যা-ই হোক (পুরনো ডোমেইন/APP_URL ভুল) নিজের API থেকেই ছবি আনা হয়
  const ownPath = /^(?:\/public)?\/(?:storage|api\/media)\/(?:products|avatars|voice|sliders|brands|landings|chat)\//i.test(url.pathname);
  const ours = ownPath || LOCAL.test(host) || (!!apiHost && (h === apiHost || h.endsWith("." + apiHost) || apiHost.endsWith("." + h)));

  const sp = url.pathname.match(/^(?:\/public)?\/storage\/(.+)$/i);
  if (sp && ours) return fix(media(sp[1] + url.search, B || url.origin));
  const mp = url.pathname.match(/^(?:\/public)?\/api\/media\/(.+)$/i);
  if (mp && ours) return fix(media(mp[1], B || url.origin));

  return fix(url.href === v || v.startsWith("//") ? url.href : v);
}

/**
 * WebGL (3D টেক্সচার) এর জন্য: বাইরের সাইটের (CORS হেডার নেই এমন) ছবি আমাদের API-র /api/imgproxy দিয়ে আনে।
 * আমাদের নিজের /api/media ছবি, data:/blob: এবং Unsplash (CORS দেয়) যেমন আছে তেমন থাকে।
 */
export function glSrc(src: string, base?: string): string {
  if (!src || /^(data:|blob:)/i.test(src)) return src;
  const B = (base ?? process.env.NEXT_PUBLIC_API_BASE ?? "").trim().replace(/\/$/, "");
  if (!B || !/^https?:\/\//i.test(src)) return src;
  if (src.startsWith(B + "/api/media/") || src.startsWith(B + "/api/imgproxy")) return src;
  try { if (/(^|\.)images\.unsplash\.com$/i.test(new URL(src).hostname)) return src; } catch { return src; }
  return `${B}/api/imgproxy?url=${encodeURIComponent(src)}`;
}
