/** ক্লায়েন্ট ও সার্ভার — দুই জায়গাতেই নিরাপদে import করা যায় (সার্ভার-অনলি কিছু নেই) */
export type Category = { id: string; name: string; icon?: string | null; count?: number | null; show_home?: boolean; sort?: number };
export type Brand = { id: string; name: string; logo?: string | null; color?: string; count?: number; categories?: string[] };
export type Shop = { id: string; name: string; subtitle?: string; style?: string; accent?: string; description?: string; products?: Product[] };
export type Product = {
  id: string; shopId?: string; name: string; price: number; kind?: string; color?: string;
  image?: string | null; images?: string[]; link?: string | null; description?: string | null; stock?: number;
  condition?: "new" | "old"; product_type?: "physical" | "digital" | string; digital_kind?: string | null; category?: Category | null; created_at?: string;
  seller?: { id: string; name: string; avatar?: string | null; verified?: boolean };
  sizes?: string[]; colors?: string[]; delivery_note?: string | null;
  old_price?: number | null; discount?: number | null; specs?: { label: string; value: string }[]; preview_url?: string | null;
  rating?: { count: number; avg: number | null }; reviews?: { author: string; rating: number; body: string; date: string }[];
  reward?: number; // ক্রেতা প্রতি পিসে এই ক্যাশব্যাক পাবে
  brand?: Brand | null; home_featured?: boolean; home_order?: number;
  shop?: Shop; related?: Product[];
};

export const taka = (n: number | string) => "৳" + Number(n).toLocaleString("en-US");

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");

/** /storage/... ছবির ঠিকানা ঠিক করে: ডাটাবেসে localhost থাকলেও মোবাইল/অন্য পিসিতে API-র আসল ঠিকানা দিয়ে দেখায় */
export const fixUrl = (u?: string | null): string => {
  const s = (u ?? "").trim();
  if (!s) return "";
  // /storage/... ছবি এখন /api/media/... দিয়ে আসে (CORS সহ; storage:link না থাকলেও চলে)
  const m = s.match(/^(?:https?:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3})(?::\d+)?)?\/storage\/(.+)$/i);
  if (m) return `${API_BASE}/api/media/${m[1]}`;
  if (s.startsWith(API_BASE + "/storage/")) return `${API_BASE}/api/media/${s.slice(API_BASE.length + 9)}`;
  return s;
};

const svgFallback = (p: Pick<Product, "color" | "name">) =>
  "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='600' height='500'><rect width='600' height='500' fill='${p.color ?? "#334155"}'/><text x='300' y='260' font-size='44' fill='#fff' text-anchor='middle' font-family='Arial'>${p.name.replace(/[<>&]/g, "")}</text></svg>`);

/** পণ্যের সব আসল ছবি (কভার প্রথমে, ডুপ্লিকেট ছাড়া) — না থাকলে খালি তালিকা */
export const realImages = (p: Pick<Product, "image" | "images">): string[] =>
  Array.from(new Set([p.image, ...(p.images ?? [])].map(fixUrl).filter((u) => /^https?:\/\//i.test(u))));

/** কভার ছবি; ছবি না থাকলে রঙিন SVG ফলব্যাক */
export const imgOf = (p: Pick<Product, "image" | "images" | "color" | "name">) => realImages(p)[0] ?? svgFallback(p);

/** গ্যালারির জন্য সব ছবি (একটিও না থাকলে ফলব্যাক ১টি) */
export const imgList = (p: Pick<Product, "image" | "images" | "color" | "name">) => {
  const l = realImages(p);
  return l.length ? l : [svgFallback(p)];
};
export const fallbackImg = svgFallback;

export const SORTS: [string, string][] = [
  ["newest", "নতুন আগে"], ["oldest", "পুরনো আগে"], ["price_asc", "কম দাম → বেশি দাম"], ["price_desc", "বেশি দাম → কম দাম"],
];
export const CONDITIONS: [string, string][] = [["", "সব"], ["new", "নতুন"], ["old", "পুরনো (ব্যবহৃত)"]];
export const condLabel = (c?: string) => (c === "old" ? "পুরনো" : "নতুন");

/** 3D মলের মডেলের ধরন (অ্যাডমিন ফর্মে ব্যবহৃত) */
export const KINDS: [string, string][] = [["box", "সাধারণ"], ["tshirt", "টি-শার্ট"], ["jacket", "জ্যাকেট"], ["sneaker", "জুতা"], ["glasses", "সানগ্লাস"], ["bag", "ব্যাগ"], ["watch", "ঘড়ি"], ["phone", "ফোন"], ["camera", "ক্যামেরা"], ["headphone", "হেডফোন"], ["chair", "চেয়ার"], ["lamp", "ল্যাম্প"], ["plant", "গাছ"], ["book", "বই"], ["jar", "জার"], ["chocolate", "চকলেট"], ["coffee", "কফি"], ["bottle", "বোতল"]];

/** ডিজিটাল পণ্যের ধরন: [কী, আইকন, লেবেল] — /digital পৃষ্ঠায় ব্যবহৃত */
export const DIGITAL_KINDS: [string, string, string][] = [
  ["ai-packages", "🤖", "AI প্যাকেজ"],
  ["mobile-apps", "📱", "মোবাইল অ্যাপ"],
  ["websites", "🌐", "ওয়েবসাইট"],
  ["software", "💻", "সফটওয়্যার"],
  ["digital-others", "✨", "অন্যান্য ডিজিটাল পণ্য"],
];

/** ডিজিটাল পণ্যের ধরনের বাংলা নাম (যেমন "ai-packages" → "AI প্যাকেজ") */
export const digitalLabel = (k?: string | null): string => DIGITAL_KINDS.find((d) => d[0] === k)?.[2] ?? "ডিজিটাল পণ্য";

/** রেফার বোনাস (৳) — ব্যাকএন্ডের config('services.referral_bonus') এর ডিফল্ট ৫ এর সাথে মিলিয়ে রাখুন; রেজিস্টার ফর্মে দেখায় */
export const REFERRAL_BONUS = Number(process.env.NEXT_PUBLIC_REFERRAL_BONUS) || 5;
