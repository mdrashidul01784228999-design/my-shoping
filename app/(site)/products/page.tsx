import type { Metadata } from "next";
import { abs } from "../../seo/site";
import ProductListing, { type SP } from "@/components/ProductListing";

const FILTERS = ["q", "category", "condition", "type", "min", "max", "sort", "in_stock", "shop", "brand", "deals"]; // brand: ব্র্যান্ড-পেজ ইনডেক্স হয় /category/…?brand= এ, তাই এখানে noindex

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const q = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  const filtered = FILTERS.some((k) => sp[k]); // ফিল্টার/সার্চ পেজ ইনডেক্স হবে না (ডুপ্লিকেট কনটেন্ট এড়াতে)
  const page = Math.max(1, Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1);
  return {
    title: q ? `"${q}" এর ফলাফল` : `সব পণ্য – নতুন, পুরনো ও ডিজিটাল, সেরা দামে${page > 1 ? ` (পৃষ্ঠা ${page.toLocaleString("bn-BD")})` : ""}`,
    description: "জামা-কাপড়, গ্যাজেট, হোম ডেকর, গ্রোসারির নতুন ও পুরনো পণ্য এবং AI প্যাকেজ, অ্যাপ, ওয়েবসাইট ও সফটওয়্যার — সব এক জায়গায়। ক্যাটাগরি, দাম ও অবস্থা অনুযায়ী খুঁজুন।",
    // প্রতিটি পৃষ্ঠার নিজস্ব canonical — নইলে ২য়-৩য় পৃষ্ঠার পণ্য গুগল খুঁজে পায় না
    alternates: { canonical: page > 1 ? `/products?page=${page}` : "/products" },
    openGraph: { type: "website", locale: "bn_BD", url: abs(page > 1 ? `/products?page=${page}` : "/products"), title: q ? `"${q}" এর ফলাফল` : "সব পণ্য – নতুন, পুরনো ও ডিজিটাল", description: "নতুন ও পুরনো পণ্য, AI প্যাকেজ, অ্যাপ, ওয়েবসাইট ও সফটওয়্যার — সেরা দামে, সারা বাংলাদেশে ডেলিভারি।" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function Products({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  return (
    <>
      <h1 className="mb-5 text-3xl font-extrabold">{q ? <>&quot;{q}&quot; এর <span className="gold-text">ফলাফল</span></> : <>সব <span className="gold-text">পণ্য</span></>}</h1>
      <ProductListing sp={sp} basePath="/products" />
    </>
  );
}
