import FilterBar, { type Filters } from "./FilterBar";
import CategoryRail from "./CategoryRail";
import InfiniteGrid from "./InfiniteGrid";
import BrandGrid from "./BrandGrid";
import { getBrands, getCategories, getProductsPage } from "@/lib/api";
import type { Brand } from "@/lib/product";
import JsonLd from "@/app/seo/JsonLd";
import { abs } from "@/app/seo/site";

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** /products ও /category/[slug] — দুই জায়গায় একই তালিকা, ফিল্টার ও পেজিনেশনসহ (সার্ভার-রেন্ডার → SEO) */
export default async function ProductListing({ sp, basePath, category }: { sp: SP; basePath: string; category?: string }) {
  const cur: Filters = {
    q: one(sp.q).trim(), category: category ?? one(sp.category), condition: one(sp.condition), type: one(sp.type), min: one(sp.min), max: one(sp.max),
    sort: one(sp.sort) || "newest", in_stock: one(sp.in_stock),
  };
  const brand = one(sp.brand).trim(); // ?brand=samsung
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const qs = new URLSearchParams({ per_page: "12", page: String(page), sort: cur.sort });
  (["q", "category", "condition", "type", "min", "max", "in_stock"] as const).forEach((k) => cur[k] && qs.set(k, cur[k]));
  if (brand) qs.set("brand", brand);
  const deals = one(sp.deals) === "1"; // হোমের "Deals" মেনু: শুধু ছাড়ের পণ্য
  if (deals) qs.set("deals", "1");

  const brandCat = category ?? cur.category;
  const [data, categories, brands] = await Promise.all([getProductsPage(qs.toString()), getCategories(), brandCat ? getBrands(brandCat) : Promise.resolve([] as Brand[])]);

  // পেজিনেশন লিংকে ফিল্টার ধরে রাখা
  const keep: Record<string, string> = {};
  (["q", "condition", "type", "min", "max", "in_stock"] as const).forEach((k) => cur[k] && (keep[k] = cur[k]));
  if (brand) keep.brand = brand;
  if (deals) keep.deals = "1";
  if (cur.sort !== "newest") keep.sort = cur.sort;
  if (basePath === "/products" && cur.category) keep.category = cur.category;

  // অটো-স্ক্রলে পরের পাতা আনার জন্য ফিল্টারের কুয়েরি (page ছাড়া)
  const feedQs = new URLSearchParams(qs); feedQs.delete("page");
  // ক্যাটাগরি রেলে ফিল্টার ধরে রাখা (ক্যাটাগরি বাদে)
  const railKeep = { ...keep }; delete railKeep.category;
  const sig = `${basePath}?${feedQs}`;
  /** ব্র্যান্ডে ক্লিক করলে সেই ব্র্যান্ডের পণ্য; আবার ক্লিক বা "সব" চাপলে ফিল্টার সরে */
  const brandHref = (slug: string | null) => {
    const p = new URLSearchParams(railKeep); p.delete("brand");
    if (basePath === "/products" && cur.category) p.set("category", cur.category);
    if (slug) p.set("brand", slug);
    const s = p.toString(); return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <>
      {/* এই পৃষ্ঠার পণ্যের তালিকা — গুগলকে কাঠামো বুঝতে সাহায্য করে */}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: data.products.map((p, i) => ({ "@type": "ListItem", position: (page - 1) * 12 + i + 1, url: abs(`/products/${p.id}`), name: p.name })) }} />
      {brands.length > 0 && <BrandGrid brands={brands} active={brand} hrefFor={brandHref} />}
      <CategoryRail categories={categories.filter((c) => (c.count ?? 0) > 0)} active={cur.category} basePath={basePath} keep={railKeep} />
      <div className="mt-3"><FilterBar basePath={basePath} categories={categories} current={cur} hideCats /></div>
      <p className="muted mb-3 mt-5 text-sm">{data.meta.total.toLocaleString("bn-BD")}টি পণ্য পাওয়া গেছে</p>
      {data.products.length ? (
        <InfiniteGrid key={sig} initial={data.products} meta={data.meta} qs={feedQs.toString()} basePath={basePath} keep={keep} />
      ) : (
        <div className="card p-10 text-center"><p className="floaty text-5xl">🔍</p><p className="muted mt-3">কোনো পণ্য পাওয়া যায়নি। ফিল্টার বদলে আবার চেষ্টা করুন।</p></div>
      )}
    </>
  );
}
