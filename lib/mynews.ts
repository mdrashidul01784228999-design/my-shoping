/** মাইনিউজ (ফেসবুকের মতো পোস্ট) — টাইপ ও ছোট সাহায্যকারী। কোড: components/mynews/*, app/mynews/* */

export type ReactionKey = "like" | "love" | "haha" | "wow" | "sad" | "angry";
export const REACTIONS: { k: ReactionKey; e: string; l: string }[] = [
  { k: "like", e: "👍", l: "লাইক" },
  { k: "love", e: "❤️", l: "ভালোবাসা" },
  { k: "haha", e: "😂", l: "হা হা" },
  { k: "wow", e: "😮", l: "ওয়াও" },
  { k: "sad", e: "😢", l: "দুঃখ" },
  { k: "angry", e: "😡", l: "রাগ" },
];
export const reactionOf = (k: ReactionKey | null | undefined) => REACTIONS.find((r) => r.k === k);
export type Reactions = Partial<Record<ReactionKey, number>>;

export type NewsAuthor = { id: string; name: string; avatar: string | null; verified: boolean; subscribed?: boolean; subscribers?: number };
export type NewsShared = { id: number; body: string | null; images: string[]; created_at: string; author: NewsAuthor } | { deleted: true };
export type NewsPost = {
  id: number; body: string | null; images: string[]; created_at: string; author: NewsAuthor;
  likes: number; reactions: Reactions; my_reaction: ReactionKey | null; comments: number; shares: number; views: number;
  liked: boolean; mine: boolean; can_delete: boolean; commenters: NewsAuthor[]; shared: NewsShared | null;
};
export type NewsComment = {
  id: number; parent_id: number | null; body: string; created_at: string; author: NewsAuthor;
  mine: boolean; can_delete: boolean; replies: NewsComment[];
};
export type NewsEarn = {
  today: { day: string; points: number; rate: number; estimate: number; max_points: number };
  per_view: number; settle_at: string; balance: number;
  history: { day: string; points: number; rate: number; amount: number }[];
  stats: { posts: number; views: number; likes: number; comments: number; subscribers: number };
  limits: { posts_today: number; max_posts: number };
  chat: ChatEarn;
};
/** GET /news/live — রিয়েলটাইম: দেখানো পোস্টের নতুন সংখ্যা, মুছে/লুকানো পোস্টের আইডি, নতুন পোস্টের সংখ্যা */
export type NewsLive = {
  stats: Record<string, { likes: number; comments: number; shares: number; views: number; reactions: Reactions }>;
  gone: number[]; new: number;
};
export type NewsAuthorInfo = NewsAuthor & { online?: boolean; last_seen?: string | null; subscribers: number; subscribed: boolean; posts: number; views: number; likes: number; mine: boolean; joined: string | null };

export const bn = (n: number) => Number(n).toLocaleString("bn-BD");
/** ভয়েসের সময় → ০:০৭ (বাংলা অংক) */
export const fmtDur = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${bn(Math.floor(s / 60))}:${bn(Math.floor((s % 60) / 10))}${bn(s % 10)}`; };

/** "এইমাত্র / ৫ মিনিট আগে / ২ ঘণ্টা আগে / ৩ দিন আগে / তারিখ" */
export function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 45) return "এইমাত্র";
  if (s < 3600) return `${bn(Math.floor(s / 60) || 1)} মিনিট আগে`;
  if (s < 86400) return `${bn(Math.floor(s / 3600))} ঘণ্টা আগে`;
  if (s < 86400 * 7) return `${bn(Math.floor(s / 86400))} দিন আগে`;
  return new Date(t).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
}

/** নামের হ্যাশ থেকে কার্ডের রঙের ছটা (প্রতিটি লেখকের কার্ড আলাদা আভা পায়) */
export const hueOf = (key: string): number => { let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360; return h; };

/** রিঅ্যাকশনের সংখ্যা অনুযায়ী সেরা কয়টি ইমোজি (বেশি থেকে কম) */
export const topReactions = (rx: Reactions, n = 3) =>
  REACTIONS.filter((r) => (rx[r.k] ?? 0) > 0).sort((a, b) => (rx[b.k] ?? 0) - (rx[a.k] ?? 0)).slice(0, n);

/** মাইনিউজের ভিউ-ট্যাব (URL এর ?v=) */
export type MnView = "all" | "subs" | "mine" | "earn";

/** মেসেঞ্জার */
export type ChatThread = NewsAuthor & { subscribed: boolean; unread: number; online: boolean; last_seen: string | null; typing: boolean; last: { body: string; mine: boolean; at: string; audio?: string | null; image?: string | null } | null };
export type ChatMsg = { id: number; body: string; mine: boolean; at: string; read: boolean; reactions?: Record<string, number> | []; my?: string | null; image?: string | null; audio?: string | null; audio_ms?: number | null };
/** মেসেঞ্জারের মেসেজ রিঅ্যাকশন — ক্রম: 👍 ❤️ 😂 😮 😢 😡 (ব্যাকএন্ডের ChatController::REACTIONS এর সাথে মিল রাখুন) */
export const MSG_REACTIONS: { type: string; emoji: string; label: string }[] = [
  { type: "like", emoji: "👍", label: "লাইক" }, { type: "love", emoji: "❤️", label: "লাভ" }, { type: "haha", emoji: "😂", label: "হাহা" },
  { type: "wow", emoji: "😮", label: "ওয়াও" }, { type: "sad", emoji: "😢", label: "স্যাড" }, { type: "angry", emoji: "😡", label: "রাগ" },
];
export type ChatPage = { peer: NewsAuthor & { online: boolean; last_seen: string | null; hidden?: boolean }; typing: boolean; messages: ChatMsg[]; more: boolean; read_upto: number; can_send: boolean; lock: "sub" | "closed" | "self" | null };

/** অ্যাক্টিভ স্ট্যাটাসের লেখা: "অ্যাক্টিভ আছে" / "৫ মিনিট আগে অ্যাক্টিভ ছিল" */
export const seenText = (online?: boolean, last?: string | null): string => (online ? "অ্যাক্টিভ আছে" : last ? `${timeAgo(last)} অ্যাক্টিভ ছিল` : "");

/** মেসেঞ্জারের পয়েন্ট ও মাসিক টাকা (GET /my/news → chat) */
export type ChatDayState = "before" | "active" | "missed" | "today" | "today_ok" | "future";
export type ChatEarn = {
  today: { points: number; cap: number; msgs: number; active: boolean; min_active: number };
  per_msg: number; peer_cap: number; value: number; min_days: number;
  month: { key: string; days: { d: number; p: number; s: ChatDayState }[]; total_days: number; active_days: number; missed: number; points: number; required_days: number; allowed_miss: number; failed: boolean; estimate: number };
  history: { month: string; points: number; active_days: number; required_days: number; qualified: boolean; amount: number }[];
};

/** আমার মাইনিউজ সেটিং (GET/PUT /my/news/settings) */
export type NewsPrefs = { show_active: boolean; show_typing: boolean; allow_messages: "subs" | "none"; notify_posts: boolean; notify_activity: boolean };

/** "2026-12" → "ডিসেম্বর ২০২৬" */
export const monthLabel = (key: string): string => { const [y, m] = key.split("-").map(Number); return new Date(y, (m || 1) - 1, 1).toLocaleDateString("bn-BD", { month: "long", year: "numeric" }); };

/** মাইনিউজের ছবির লিংক — পণ্যের ছবির মতোই: /storage/... → {API}/api/media/... (storage:link ছাড়াও চলে, CORS সহ) */
const IMG_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");
export function fileUrl(u?: string | null): string {
  const v = (u ?? "").toString().trim();
  if (!v) return "";
  if (/^(data:|blob:)/i.test(v)) return v;
  const base = IMG_BASE.replace(/^https?:\/\//i, "");
  // 1) /storage/x বা storage/x (relative) 2) যেকোনো হোস্টের .../storage/x যেখানে হোস্ট localhost/LAN/আমাদের API
  const m =
    v.match(/^\/?storage\/(.+)$/i) ||
    v.match(/^(?:https?:)?\/\/[^/]+(?:\/public)?\/storage\/((?:avatars|products|voice|chat)\/.+)$/i) || // আমাদের আপলোড ফোল্ডার — হোস্ট যা-ই হোক
    v.match(/^(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.\d{1,3}\.\d{1,3})(?::\d+)?\/storage\/(.+)$/i) ||
    (v.replace(/^https?:\/\//i, "").startsWith(base + "/storage/") ? [v, v.replace(/^https?:\/\//i, "").slice(base.length + 9)] : null);
  if (m) return `${IMG_BASE}/api/media/${m[1]}`;
  if (/^(?:https?:)?\/\/[^/]+\/api\/media\//i.test(v) || v.startsWith("/api/media/")) {
    const out = v.startsWith("/") && !v.startsWith("//") ? IMG_BASE + v : v.startsWith("//") ? "https:" + v : v;
    return /^https:\/\//i.test(IMG_BASE) ? out.replace(/^http:\/\//i, "https://") : out;
  }
  let out = v.startsWith("//") ? "https:" + v : /^https?:\/\//i.test(v) ? v : IMG_BASE + (v.startsWith("/") ? v : "/" + v);
  if (/^https:\/\//i.test(IMG_BASE)) out = out.replace(/^http:\/\//i, "https://"); // https সাইটে http ছবি ব্লক হয়
  return out;
}
