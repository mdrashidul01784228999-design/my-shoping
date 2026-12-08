import { cache } from "react";
import { unstable_noStore as noStore } from "next/cache";

/** সার্ভার-সাইড (SSR) ডেটা ফেচ — Google ক্রল করার সময় সম্পূর্ণ HTML পায় */
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");

import type { Brand, Category, Product, Shop } from "./product";
export { imgList, taka } from "./product"; // পণ্য পেজ ওগুলো @/lib/api থেকে নেয়
export * from "./product";

async function get<T>(path: string, revalidate = 300): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}/api${path}`, { next: { revalidate }, signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null; // API বন্ধ থাকলেও পেজ ভাঙবে না
  }
}

/** API/ডাটাবেস চালু আছে কি? — ডেটা না পেলে "৪০৪" নাকি "সার্ভার বন্ধ" তা আলাদা করতে। বন্ধ হলে ওই রেন্ডার ক্যাশ হয় না (ভুল ৪০৪ আটকে থাকবে না) */
export async function apiReachable(): Promise<boolean> {
  try {
    const r = await fetch(`${BASE}/api/categories`, { cache: "no-store", signal: AbortSignal.timeout(3000), headers: { Accept: "application/json" } });
    if (r.ok) return true;
  } catch { /* নিচে noStore */ }
  noStore();
  return false;
}

export const getShops = cache(async () => (await get<{ shops: Shop[] }>("/shops"))?.shops ?? []);
export const getShop = cache(async (slug: string) => get<Shop>(`/shops/${encodeURIComponent(slug)}`));
export const getProducts = cache(async (qs = "") => (await get<{ products: Product[] }>(`/products${qs}`))?.products ?? []);
export const getCategories = cache(async () => (await get<{ categories: Category[] }>("/categories"))?.categories ?? []);
export const getBrands = cache(async (category = "") => (await get<{ brands: Brand[] }>(`/brands${category ? `?category=${encodeURIComponent(category)}` : ""}`, 120))?.brands ?? []);
export type StoreData = {
  store: { id: string; name: string; bio?: string | null; active: boolean; avatar?: string | null; verified?: boolean; joined?: string };
  products: Product[]; brands: Brand[];
  landings?: { slug: string; headline?: string | null; color?: string | null; product: Product }[];
};
/** ইউজারের নিজস্ব স্টোর (/store/U10005); না পেলে null */
export const getStore = cache(async (id: string) => get<StoreData>(`/store/${encodeURIComponent(id)}`, 30));
export type LandingData = {
  landing: { headline?: string | null; subheadline?: string | null; cta_text?: string | null; whatsapp?: string | null; color?: string | null; features: string[]; theme?: string | null; shape?: string | null; offer_title?: string | null; offer_ends_at?: string | null; design?: Record<string, string | boolean> | null };
  product: Product; seller: { id: string; name: string; verified?: boolean; avatar?: string | null } | null; shipping: number;
};
/** পণ্যের ল্যান্ডিং পেজ (/lp/{slug}); চালু না থাকলে null */
export const getLanding = cache(async (slug: string) => get<LandingData>(`/lp/${encodeURIComponent(slug)}`, 15));
export type Page = { products: Product[]; meta: { page: number; last_page: number; total: number } };
/** ফিল্টার/সার্চ/সর্টসহ পেজিনেটেড পণ্য তালিকা */
export const getProductsPage = async (qs: string): Promise<Page> =>
  (await get<Page>(`/products?${qs}`, 60)) ?? { products: [], meta: { page: 1, last_page: 1, total: 0 } };
/** পণ্যের পেজ: শুধু আসল 404 হলে null (→ "পাওয়া যায়নি"); API/ডাটাবেস বন্ধ বা ৫০০ হলে undefined (→ বন্ধ-অবস্থার কার্ড, ক্যাশ হয় না) */
export const getProduct = cache(async (slug: string): Promise<Product | null | undefined> => {
  let res: Response | undefined;
  for (let i = 0; i < 3 && !res; i++) { // ধীর/একসাথে বেশি রিকোয়েস্টে ফেইল করলে ৩ বার চেষ্টা
    try {
      res = await fetch(`${BASE}/api/products/${encodeURIComponent(slug)}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(10000), headers: { Accept: "application/json" } });
    } catch {
      if (i < 2) await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  // বিল্ডের সময় API না পেলে বিল্ড ভাঙবে না (পেজ পরে ৫ মিনিটের মধ্যে নিজে আপডেট হবে); চালু সাইটে আগের মতোই এরর
  if (!res && process.env.NEXT_PHASE === "phase-production-build") return null;
  if (!res) return undefined; // API বন্ধ — এরর নয়, পেজ বন্ধ-অবস্থার কার্ড দেখাবে
  if (res.status === 404) return null;
  if (!res.ok) return undefined; // ৫০০ (যেমন ডাটাবেস বন্ধ) — ভুল "পাওয়া যায়নি" নয়
  return (await res.json()) as Product;
});
export type SitemapData = {
  categories: { slug: string; updated_at: string }[]; shops: { slug: string; updated_at: string }[];
  products: { slug: string; updated_at: string; image?: string | null; product_type?: string; item_condition?: string }[];
  counts?: { digital: number; used: number };
  brands?: { category: string; brand: string; updated_at: string }[];
  landings?: { slug: string; updated_at: string }[];
  stores?: { id: string; updated_at: string }[];
};
export const getSitemap = async () => get<SitemapData>("/sitemap", 3600);

/** হোম পেজের স্লাইডার (অ্যাডমিন থেকে যোগ করা) — API বন্ধ থাকলে খালি তালিকা, তখন ডিফল্ট ব্যানার দেখায় */
export type HomeSlide = { id: number; title?: string | null; subtitle?: string | null; image: string; link?: string | null; sort?: number; active?: boolean };
export const getSliders = cache(async () => (await get<{ sliders: HomeSlide[] }>("/sliders", 60))?.sliders ?? []);
