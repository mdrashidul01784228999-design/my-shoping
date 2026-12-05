import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApiDown from "@/components/ApiDown";

import ProductCard from "@/components/ProductCard";
import { getShop, getShops, apiReachable } from "@/lib/api";
import JsonLd from "../../../seo/JsonLd";
import { abs } from "../../../seo/site";

export const revalidate = 300;
export async function generateStaticParams() { return (await getShops()).map((s) => ({ slug: s.id })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const shop = await getShop((await params).slug);
  if (!shop) return { title: "দোকান পাওয়া যায়নি", robots: { index: false } };
  const title = `${shop.name} – ${shop.subtitle ?? "দোকান"}`;
  const description = `${shop.name} (${shop.subtitle ?? ""})-এর সব পণ্য দেখুন ও সেরা দামে কিনুন। মোট ${shop.products?.length ?? 0}টি পণ্য।`;
  return { title, description, alternates: { canonical: `/shops/${shop.id}` }, openGraph: { title, description, url: abs(`/shops/${shop.id}`) } };
}

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const shop = await getShop((await params).slug);
  if (!shop) { if (await apiReachable()) notFound(); return <ApiDown what="দোকানটি" />; }
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") },
          { "@type": "ListItem", position: 2, name: shop.name, item: abs(`/shops/${shop.id}`) },
        ],
      }} />
      <nav aria-label="breadcrumb" className="muted mb-3 text-sm"><Link href="/">হোম</Link> / {shop.name}</nav>
      <h1 className="text-3xl font-extrabold">{shop.name} <span className="muted text-base font-normal">– {shop.subtitle}</span></h1>
      {shop.description && <p className="muted mt-2 text-sm">{shop.description}</p>}
      <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        {(shop.products ?? []).map((p, i) => <ProductCard key={p.id} p={{ ...p, shopId: shop.id }} priority={i < 4} />)}
      </div>
    </>
  );
}
