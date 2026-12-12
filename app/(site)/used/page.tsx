import type { Metadata } from "next";
import Link from "next/link";
import InfiniteGrid from "@/components/InfiniteGrid";
import { getCategories, getProducts, getProductsPage } from "@/lib/api";
import JsonLd from "../../seo/JsonLd";
import { abs, SITE_NAME } from "../../seo/site";

export const revalidate = 300;

const title = "পুরনো পণ্য কিনুন – ব্যবহৃত ফোন, জামা-কাপড় ও গ্যাজেট কম দামে";
const description = "বাংলাদেশে পুরনো (ব্যবহৃত) পণ্য কেনাবেচা। মোবাইল, গ্যাজেট, জামা-কাপড়সহ সব ধরনের ইউজড পণ্য সাশ্রয়ী দামে কিনুন — বিক্রেতার নাম ও আইডিসহ।";

// পণ্য একটিও না থাকলে পেজটি ইনডেক্স হবে না (পাতলা পেজ গুগলের চোখে খারাপ)
export async function generateMetadata(): Promise<Metadata> {
  const has = (await getProducts("?condition=old&sort=newest&per_page=1")).length > 0;
  return {
    title, description, alternates: { canonical: "/used" },
    openGraph: { title, description, url: abs("/used"), type: "website", locale: "bn_BD", siteName: SITE_NAME },
    robots: has ? undefined : { index: false, follow: true },
  };
}

/** পুরনো পণ্যের হাব পেজ — "পুরনো মোবাইল কিনুন" ধরনের সার্চে ল্যান্ড করার জন্য */
export default async function UsedHub() {
  const [page, cats] = await Promise.all([getProductsPage("condition=old&sort=newest&per_page=12"), getCategories()]);
  const products = page.products;

  return (
    <>
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: abs("/used") },
        { "@context": "https://schema.org", "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/products/${p.id}`), name: p.name })) },
        { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") }, { "@type": "ListItem", position: 2, name: "পুরনো পণ্য", item: abs("/used") },
        ] },
      ]} />
      <nav aria-label="breadcrumb" className="muted mb-3 text-sm"><Link href="/" className="hover:text-white">হোম</Link> / <span className="text-white">পুরনো পণ্য</span></nav>
      <h1 className="text-3xl font-extrabold">♻️ <span className="gold-text">পুরনো পণ্য</span> কেনাবেচা</h1>
      <p className="muted mt-2 max-w-3xl text-sm leading-7">{description}</p>

      <nav aria-label="ক্যাটাগরি" className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1">
        {cats.filter((c) => (c.count ?? 0) > 0 && !["ai-packages", "mobile-apps", "websites", "software", "digital-others"].includes(c.id)).map((c) => (
          <Link key={c.id} href={`/category/${c.id}?condition=old`} className="chip"><span>{c.icon}</span>{c.name}</Link>
        ))}
      </nav>

      <section className="mt-6">
        {products.length ? (
          <InfiniteGrid initial={products} meta={page.meta} qs="condition=old&sort=newest&per_page=12" basePath="/products" keep={{ condition: "old" }} />
        ) : <div className="card p-8 text-center"><p className="muted">এখনও কোনো পুরনো পণ্য নেই।</p></div>}
        <p className="mt-5"><Link href="/products?condition=old" className="text-sm text-[var(--gold)] hover:underline">ফিল্টার ও দাম অনুযায়ী সব পুরনো পণ্য দেখুন →</Link></p>
      </section>

      <section className="card mt-10 p-6 text-sm leading-7">
        <h2 className="text-lg font-bold">আপনার পুরনো পণ্য বিক্রি করুন</h2>
        <p className="muted mt-2">রেজিস্ট্রেশন করে ছবি তুলে পণ্য আপলোড করুন — অনুমোদনের পর আপনার নাম ও আইডিসহ পণ্য লাইভ হবে এবং প্রতিটি অনুমোদিত আপলোডে বোনাস পাবেন। <Link href="/account?tab=products" className="text-[var(--gold)] underline">এখনই আপলোড করুন</Link>।</p>
      </section>
    </>
  );
}
