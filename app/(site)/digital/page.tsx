import type { Metadata } from "next";
import Link from "next/link";
import InfiniteGrid from "@/components/InfiniteGrid";
import LivePreview from "@/components/LivePreview";
import { getCategories, getProducts, getProductsPage } from "@/lib/api";
import { taka } from "@/lib/product";
import { DIGITAL_KINDS } from "@/lib/product";
import JsonLd from "../../seo/JsonLd";
import { abs, CATEGORY_COPY, SITE_NAME } from "../../seo/site";

export const revalidate = 300;

const title = "ডিজিটাল পণ্য – AI প্যাকেজ, মোবাইল অ্যাপ, ওয়েবসাইট ও রেডিমেড সফটওয়্যার";
const description = "Gemini, Claude, ChatGPT-সহ AI প্যাকেজ এবং রেডিমেড মোবাইল অ্যাপ, ওয়েবসাইট ও সফটওয়্যার কিনুন সাশ্রয়ী দামে। কোনো ডেলিভারি চার্জ নেই — ফোন/WhatsApp-এ ডেলিভারি।";

// পণ্য একটিও না থাকলে পেজটি ইনডেক্স হবে না (পাতলা পেজ গুগলের চোখে খারাপ)
export async function generateMetadata(): Promise<Metadata> {
  const has = (await getProducts("?type=digital&sort=newest&per_page=1")).length > 0;
  return {
    title, description, alternates: { canonical: "/digital" },
    openGraph: { title, description, url: abs("/digital"), type: "website", locale: "bn_BD", siteName: SITE_NAME },
    robots: has ? undefined : { index: false, follow: true },
  };
}

/** ডিজিটাল পণ্যের হাব পেজ — "রেডিমেড ওয়েবসাইট কিনুন", "AI প্যাকেজ" ধরনের সার্চে ল্যান্ড করার জন্য */
export default async function DigitalHub() {
  const [page, cats] = await Promise.all([getProductsPage("type=digital&sort=newest&per_page=12"), getCategories()]);
  const products = page.products;
  const demos = products.filter((p) => p.preview_url).slice(0, 6); // লাইভ প্রিভিউ আছে এমন পণ্য
  const digitalCats = cats.filter((c) => ["ai-packages", "mobile-apps", "websites", "software", "digital-others"].includes(c.id) && (c.count ?? 0) > 0);

  return (
    <>
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: abs("/digital") },
        { "@context": "https://schema.org", "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/products/${p.id}`), name: p.name })) },
        { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") }, { "@type": "ListItem", position: 2, name: "ডিজিটাল পণ্য", item: abs("/digital") },
        ] },
      ]} />
      <nav aria-label="breadcrumb" className="muted mb-3 text-sm"><Link href="/" className="hover:text-white">হোম</Link> / <span className="text-white">ডিজিটাল পণ্য</span></nav>
      <h1 className="text-3xl font-extrabold">💻 <span className="gold-text">ডিজিটাল পণ্য</span></h1>
      <p className="muted mt-2 max-w-3xl text-sm leading-7">{description}</p>

      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5" aria-label="ডিজিটাল ক্যাটাগরি">
        {(digitalCats.length ? digitalCats : []).map((c) => (
          <Link key={c.id} href={`/category/${c.id}`} title={CATEGORY_COPY[c.id]?.title ?? c.name} className="card card-hover p-4 text-center">
            <div className="text-3xl">{c.icon}</div><h2 className="mt-1 text-sm font-bold">{c.name}</h2><p className="muted text-xs">{(c.count ?? 0).toLocaleString("bn-BD")}টি</p>
          </Link>
        ))}
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold">নতুন <span className="gold-text">ডিজিটাল পণ্য</span></h2>
          <Link href="/products?type=digital" className="text-sm text-[var(--gold)] hover:underline">ফিল্টার করে সব দেখুন →</Link>
        </div>
        {products.length ? (
          // নিচে স্ক্রল করলেই পরের ডিজিটাল পণ্য নিজে নিজে লোড হয়
          <InfiniteGrid initial={products} meta={page.meta} qs="type=digital&sort=newest&per_page=12" basePath="/products" keep={{ type: "digital" }} />
        ) : <div className="card p-8 text-center"><p className="muted">এখনও কোনো ডিজিটাল পণ্য নেই।</p></div>}
      </section>

      {demos.length > 0 && (
        <section className="mt-10" aria-label="লাইভ প্রিভিউ">
          <h2 className="text-xl font-bold">👁️ কেনার আগে <span className="gold-text">লাইভ দেখুন</span></h2>
          <p className="muted mt-1 text-sm">ওয়েবসাইট, অ্যাপ বা সফটওয়্যারের আসল রূপ মোবাইল/ট্যাব/ডেস্কটপ মাপে ঘুরে দেখুন।</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {demos.map((p) => (
              <li key={p.id} className="card flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><Link href={`/products/${p.id}`} className="block truncate font-bold hover:underline">{p.name}</Link><span className="muted text-xs">{taka(p.price)}</span></div>
                <LivePreview url={p.preview_url!} title={p.name} className="btn btn-gold btn-sm" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card mt-10 p-6 text-sm leading-7">
        <h2 className="text-lg font-bold">কীভাবে কিনবেন?</h2>
        <ol className="muted mt-2 list-decimal space-y-1 pl-5">
          <li>পছন্দের ডিজিটাল পণ্য বেছে &quot;অর্ডারে যোগ করুন&quot; চাপুন।</li>
          <li>নাম ও মোবাইল নম্বর দিয়ে অর্ডার নিশ্চিত করুন — ঠিকানা বা ডেলিভারি চার্জ লাগে না।</li>
          <li>আমরা আপনার ফোন/WhatsApp-এ যোগাযোগ করে পেমেন্ট ও ডেলিভারির নিয়ম জানাব।</li>
        </ol>
        <p className="muted mt-3">আপনার কাছেও {DIGITAL_KINDS.map((d) => d[2].split(" (")[0]).slice(0, 4).join(", ")} থাকলে <Link href="/account?tab=products" className="text-[var(--gold)] underline">এখানে আপলোড করুন</Link> এবং প্রতিটি অনুমোদিত আপলোডে বোনাস পান।</p>
      </section>
    </>
  );
}
