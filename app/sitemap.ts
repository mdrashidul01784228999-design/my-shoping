import type { MetadataRoute } from "next";
import { getSitemap } from "@/lib/api";
import { fixUrl } from "@/lib/product";
import { abs } from "./seo/site";
import { newsGet } from "@/lib/newsServer";

export const revalidate = 3600;

/** updated_at খালি/ভুল হলেও sitemap.xml যেন না ভাঙে (Invalid Date → toISOString এরর) */
const safeDate = (v: unknown, fallback: Date = new Date()): Date => {
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? fallback : d;
};

/** Next.js sitemap-এর <image:loc> এ & escape করে না — ছবির URL-এ ?a=1&b=2 থাকলে পুরো XML ভেঙে যায় (EntityRef error) */
const xmlSafe = (u: string) => u.replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "%3C").replace(/>/g, "%3E");

/** sitemap.xml — হোম, তালিকা, ডিজিটাল/পুরনো হাব, ক্যাটাগরি, দোকান ও সব পণ্য (ছবিসহ) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const d = await getSitemap();
  const news = (await newsGet<{ posts: { id: number; updated_at: string | null }[]; authors: { id: string; updated_at: string | null }[] }>("/news/sitemap", 600)).data;
  const now = new Date();
  const latest = (d?.products ?? []).reduce<Date>((m, p) => { const t = safeDate(p.updated_at, new Date(0)); return t > m ? t : m; }, new Date(0));
  const fresh = latest.getTime() ? latest : now;

  const urls: MetadataRoute.Sitemap = [
    { url: abs("/"), lastModified: fresh, changeFrequency: "daily", priority: 1 },
    { url: abs("/products"), lastModified: fresh, changeFrequency: "daily", priority: 0.9 },
    ...(d?.counts?.digital ? [{ url: abs("/digital"), lastModified: fresh, changeFrequency: "daily" as const, priority: 0.9 }] : []),
    ...(d?.counts?.used ? [{ url: abs("/used"), lastModified: fresh, changeFrequency: "daily" as const, priority: 0.9 }] : []),
    { url: abs("/real_shop"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    // তথ্য পেজ
    { url: abs("/about-us"), lastModified: now, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: abs("/contact-us"), lastModified: now, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: abs("/privacy-policy"), lastModified: now, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: abs("/terms-and-conditions"), lastModified: now, changeFrequency: "monthly" as const, priority: 0.4 },
    // গেম: /games ও ইনডেক্স-যোগ্য গেমগুলো (noindex গেম এখানে নেই)
    { url: abs("/mynews"), lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: abs("/games"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: abs("/games/Jam"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/Snack"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/number"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/qs"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/real"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/shoter"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/sky"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: abs("/games/terget"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    // মাইনিউজ: সাম্প্রতিক পোস্ট ও লেখকদের প্রোফাইল
    ...(news?.posts ?? []).map((p) => ({ url: abs(`/mynews/${p.id}`), lastModified: safeDate(p.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.5 })),
    ...(news?.authors ?? []).map((a) => ({ url: abs(`/mynews/u/${a.id}`), lastModified: safeDate(a.updated_at, fresh), changeFrequency: "daily" as const, priority: 0.4 })),
    ...(d?.categories ?? []).map((c) => ({ url: abs(`/category/${c.slug}`), lastModified: safeDate(c.updated_at, fresh), changeFrequency: "daily" as const, priority: 0.8 })),
    ...(d?.brands ?? []).map((b) => ({ url: abs(`/category/${b.category}?brand=${b.brand}`), lastModified: safeDate(b.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...(d?.stores ?? []).map((s) => ({ url: abs(`/store/${s.id}`), lastModified: safeDate(s.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.5 })),
    ...(d?.landings ?? []).map((l) => ({ url: abs(`/lp/${l.slug}`), lastModified: safeDate(l.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(d?.shops ?? []).map((s) => ({ url: abs(`/shops/${s.slug}`), lastModified: safeDate(s.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...(d?.products ?? []).map((p) => {
      const img = fixUrl(p.image);
      return { url: abs(`/products/${p.slug}`), lastModified: safeDate(p.updated_at, fresh), changeFrequency: "weekly" as const, priority: 0.6, ...(/^https?:\/\//i.test(img) ? { images: [xmlSafe(img)] } : {}) };
    }),
  ];
  // sitemap.xml এ সর্বোচ্চ ৫০,০০০ URL — বেশি হলে গুগল পুরো ফাইল বাতিল করে; বাড়লে generateSitemaps() দিয়ে ভাগ করুন
  return urls.slice(0, 50000);
}
