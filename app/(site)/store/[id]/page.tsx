import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApiDown from "@/components/ApiDown";

import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { BrandMark } from "@/components/BrandGrid";
import ProductCard from "@/components/ProductCard";
import CopyLink from "@/components/CopyLink";
import { getStore, apiReachable } from "@/lib/api";
import JsonLd from "../../../seo/JsonLd";
import { abs } from "../../../seo/site";

export const revalidate = 30;
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const d = await getStore(id);
  if (!d) return { title: "স্টোর পাওয়া যায়নি", robots: { index: false } };
  const title = `${d.store.name} – পণ্য ও দাম`;
  const description = d.store.bio || `${d.store.name} এর সব পণ্য এক জায়গায় — সরাসরি অর্ডার করুন।`;
  return { title, description, alternates: { canonical: `/store/${d.store.id}` }, openGraph: { title, description, url: abs(`/store/${d.store.id}`) }, robots: d.store.active && d.products.length ? undefined : { index: false, follow: true } };
}

/** ইউজারের নিজস্ব স্টোর — এই পেজ থেকে অর্ডার করলে বিক্রেতার কাছে ক্রেতার নাম, মোবাইল ও ঠিকানা পৌঁছায় */
export default async function StorePage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const brand = (Array.isArray(sp.brand) ? sp.brand[0] : sp.brand) ?? "";
  const d = await getStore(id);
  if (!d) { if (await apiReachable()) notFound(); return <ApiDown what="স্টোরটি" />; }
  const { store, brands } = d;
  const products = brand ? d.products.filter((p) => p.brand?.id === brand) : d.products;

  const url = abs(`/store/${store.id}`);
  return (
    <>
      {store.active && d.products.length > 0 && (
        <JsonLd data={[
          { "@context": "https://schema.org", "@type": "Store", name: store.name, url, description: store.bio ?? undefined, image: store.avatar ?? undefined },
          { "@context": "https://schema.org", "@type": "ItemList", itemListElement: d.products.slice(0, 30).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/products/${p.id}`), name: p.name })) },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "হোম", item: abs("/") }, { "@type": "ListItem", position: 2, name: store.name, item: url }] },
        ]} />
      )}
      <nav aria-label="breadcrumb" className="muted mb-3 text-sm"><Link href="/" className="hover:text-white">হোম</Link> / স্টোর</nav>
      <header className="card mb-5 flex flex-wrap items-center gap-4 p-5">
        <Avatar src={store.avatar} name={store.name} size={76} />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold"><span className="gold-text truncate">{store.name}</span>{store.verified && <VerifiedBadge className="!h-5 !w-5" />}</h1>
          {store.bio && <p className="muted mt-1 max-w-2xl text-sm leading-6">{store.bio}</p>}
          <p className="muted mt-1 text-xs">স্টোর আইডি: <span className="badge b-violet">{store.id}</span> · {d.products.length.toLocaleString("bn-BD")}টি পণ্য</p>
        </div>
        {store.active && <CopyLink path={`/store/${store.id}`} name={store.name} className="w-full sm:w-auto sm:min-w-[22rem]" />}
      </header>

      {!store.active ? (
        <div className="card p-10 text-center"><p className="floaty text-5xl">⏳</p><p className="mt-3 font-bold">এই স্টোরের মেয়াদ শেষ</p><p className="muted mt-1 text-sm">বিক্রেতা মেয়াদ বাড়ালে আবার পণ্য দেখা যাবে।</p><Link href="/products" className="btn btn-gold mt-4">সব পণ্য দেখুন</Link></div>
      ) : (
        <>
          {brands.length > 0 && (
            <ul className="mb-4 flex gap-2 overflow-x-auto pb-1" aria-label="স্টোরের ব্র্যান্ড">
              <li><Link href={`/store/${store.id}`} className={`chip ${!brand ? "chip-on" : ""}`}>সব</Link></li>
              {brands.map((b) => (
                <li key={b.id}><Link href={`/store/${store.id}?brand=${b.id}`} className={`chip inline-flex items-center gap-1.5 ${brand === b.id ? "chip-on" : ""}`}><BrandMark b={b} size={20} />{b.name}</Link></li>
              ))}
            </ul>
          )}
          {!brand && !!d.landings?.length && (
            <section className="mb-5" aria-label="বিশেষ অফার">
              <h2 className="mb-2 text-lg font-extrabold">🚀 বিশেষ অফার</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {d.landings.map((l) => (
                  <Link key={l.slug} href={`/store/${store.id}/${l.slug}`} className="card flex items-center gap-3 p-3 transition hover:-translate-y-0.5" style={{ borderLeft: `4px solid ${l.color || "#8b5cf6"}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.product.image && <img src={l.product.image} alt={l.product.name ?? ""} className="h-16 w-16 rounded-lg object-cover" />}
                    <span className="min-w-0"><b className="block truncate">{l.headline || l.product.name}</b><span className="muted text-xs">অর্ডার করুন →</span></span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {products.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{products.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
          ) : (
            <div className="card p-10 text-center"><p className="floaty text-5xl">🛍️</p><p className="muted mt-3">এখানে এখনো কোনো পণ্য নেই।</p></div>
          )}
        </>
      )}
    </>
  );
}
