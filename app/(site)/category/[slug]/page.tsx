import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApiDown from "@/components/ApiDown";

import ProductListing, { type SP } from "@/components/ProductListing";
import { BrandMark } from "@/components/BrandGrid";
import ProductCard from "@/components/ProductCard";
import { getBrands, getCategories, getProducts, apiReachable } from "@/lib/api";
import JsonLd from "../../../seo/JsonLd";
import { abs, CATEGORY_COPY } from "../../../seo/site";

export const revalidate = 300;
export async function generateStaticParams() { return (await getCategories()).map((c) => ({ slug: c.id })); }

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const c = (await getCategories()).find((x) => x.id === slug);
  if (!c) return { title: "ক্যাটাগরি পাওয়া যায়নি", robots: { index: false } };
  const copy = CATEGORY_COPY[slug];
  const brandSlug = (Array.isArray(sp.brand) ? sp.brand[0] : sp.brand) ?? "";
  const brand = brandSlug ? (await getBrands(slug)).find((b) => b.id === brandSlug) : undefined; // ব্র্যান্ড-পেজ: "Samsung মোবাইল ও ট্যাবলেট"
  const page = Math.max(1, Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1);
  const title = `${brand ? `${brand.name} ${c.name} – সেরা দামে, সারা দেশে ডেলিভারি` : copy?.title ?? `${c.name} – নতুন ও পুরনো পণ্য, সেরা দামে`}${page > 1 ? ` (পৃষ্ঠা ${page.toLocaleString("bn-BD")})` : ""}`;
  const description = brand ? `${brand.name} ${c.name} এর সব মডেল ও দাম এক জায়গায়। স্পেসিফিকেশন দেখে ক্যাশ অন ডেলিভারিতে অর্ডার করুন।` : copy?.desc ?? `${c.name} ক্যাটাগরির সব পণ্য দেখুন। কম দাম থেকে বেশি দাম, নতুন বা পুরনো — আপনার পছন্দমতো ফিল্টার করে কিনুন।`;
  const filtered = ["q", "condition", "type", "min", "max", "sort", "in_stock"].some((k) => sp[k]);
  const empty = brandSlug ? !brand?.count : !c.count; // পণ্য নেই এমন ক্যাটাগরি ইনডেক্স হবে না (পাতলা পেজ)
  const base = brand ? `/category/${slug}?brand=${brand.id}` : `/category/${slug}`;
  const canonical = page > 1 ? `${base}${brand ? "&" : "?"}page=${page}` : base;
  return { title, description, alternates: { canonical }, openGraph: { title, description, url: abs(canonical) }, robots: filtered || empty ? { index: false, follow: true } : undefined };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const c = (await getCategories()).find((x) => x.id === slug);
  if (!c) { if (await apiReachable()) notFound(); return <ApiDown what="ক্যাটাগরিটি" />; }
  const brandSlug = (Array.isArray(sp.brand) ? sp.brand[0] : sp.brand) ?? "";
  const allBrands = await getBrands(slug);
  const brand = brandSlug ? allBrands.find((b) => b.id === brandSlug) : undefined;
  // ধাপ ২: ক্যাটাগরি বেছে এখানে এলে আগে ব্র্যান্ড/কোম্পানি বাছাই; ব্র্যান্ড বা "সব পণ্য" চাপলে তবেই পণ্যের তালিকা
  const brands = allBrands.filter((b) => (b.count ?? 0) > 0).sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  const step = !brandSlug && brands.length > 0 && !["q", "condition", "type", "min", "max", "sort", "in_stock", "page", "all"].some((k) => sp[k]);
  const preview = step ? await getProducts(`?category=${slug}&sort=newest&per_page=8`) : [];

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") },
          { "@type": "ListItem", position: 2, name: "সব পণ্য", item: abs("/products") },
          { "@type": "ListItem", position: 3, name: c.name, item: abs(`/category/${slug}`) },
          ...(brand ? [{ "@type": "ListItem", position: 4, name: brand.name, item: abs(`/category/${slug}?brand=${brand.id}`) }] : []),
        ],
      }} />
      <nav aria-label="breadcrumb" className="muted mb-3 text-sm"><Link href="/" className="hover:text-white">হোম</Link> / <Link href="/products" className="hover:text-white">সব পণ্য</Link> / <span className="text-white">{c.name}</span></nav>
      <h1 className="text-3xl font-extrabold">{c.icon} <span className="gold-text">{brand ? `${brand.name} ${c.name}` : c.name}</span></h1>
      {CATEGORY_COPY[slug] && <p className="muted mb-5 mt-2 max-w-3xl text-sm leading-7">{CATEGORY_COPY[slug].desc}</p>}
      {!CATEGORY_COPY[slug] && <div className="mb-5" />}
      {step ? (
        <>
          <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", name: `${c.name} — ব্র্যান্ড`, itemListElement: brands.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, url: abs(`/category/${slug}?brand=${b.id}`) })) }} />
          <section aria-label="ব্র্যান্ড বাছাই" className="card p-4 md:p-6">
            <p className="badge b-amber">ধাপ ২</p>
            <h2 className="mt-2 text-xl font-extrabold">কোন <span className="gold-text">ব্র্যান্ড / কোম্পানির</span> {c.name} দেখবেন?</h2>
            <ul className="stagger mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {brands.map((b) => (
                <li key={b.id}>
                  <Link href={`/category/${slug}?brand=${b.id}`} title={`${b.name} ${c.name}`} className="card card-hover flex h-full flex-col items-center gap-2 p-4 text-center">
                    <BrandMark b={b} size={72} />
                    <span className="line-clamp-1 w-full font-bold">{b.name}</span>
                    <span className="muted text-xs">{(b.count ?? 0).toLocaleString("bn-BD")}টি পণ্য</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5 text-center"><Link href={`/category/${slug}?all=1`} className="btn btn-gold">সব ব্র্যান্ডের সব {c.name} দেখুন ({(c.count ?? 0).toLocaleString("bn-BD")}টি) →</Link></div>
          </section>
          {preview.length > 0 && (
            <section className="mt-8" aria-label={`নতুন ${c.name}`}>
              <h2 className="mb-4 text-xl font-bold">নতুন <span className="gold-text">{c.name}</span></h2>
              <div className="stagger grid grid-cols-2 gap-4 md:grid-cols-4">{preview.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
            </section>
          )}
        </>
      ) : (
        <>
          {brandSlug && <p className="muted mb-3 text-sm"><Link href={`/category/${slug}`} className="text-[var(--gold)] hover:underline">← সব ব্র্যান্ড</Link></p>}
          <ProductListing sp={sp} basePath={`/category/${slug}`} category={slug} />
        </>
      )}
    </>
  );
}
