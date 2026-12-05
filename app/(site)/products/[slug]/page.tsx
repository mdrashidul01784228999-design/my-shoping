import { BrandMark } from "@/components/BrandGrid";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart from "@/components/AddToCart";
import Gallery from "@/components/Gallery";
import LivePreview from "@/components/LivePreview";
import Spin360 from "@/components/Spin360";
import ShareBox from "@/components/ShareBox";
import ProductCard from "@/components/ProductCard";
import Comments from "@/components/Comments";
import Avatar, { Stars, VerifiedBadge } from "@/components/Avatar";
import { getProduct, getProducts, imgList, taka } from "@/lib/api";
import { condLabel, digitalLabel } from "@/lib/product";
import JsonLd from "../../../seo/JsonLd";
import ApiDown from "@/components/ApiDown";
import { apiReachable } from "@/lib/api";
import { abs, CONTACT_PHONE, SHIPPING_FEE, SITE_NAME } from "../../../seo/site";

export const revalidate = 300;

/** ব্র্যান্ড (তালিকা থেকে বাছা, না থাকলে স্পেসিফিকেশনে লেখা) ও মডেলের নাম — টাইটেল, বিবরণ ও স্ট্রাকচার্ড ডেটায় ব্যবহৃত */
const brandOf = (p: { brand?: { name: string } | null; specs?: { label: string; value: string }[] }) => p.brand?.name ?? p.specs?.find((x) => /ব্র্যান্ড|brand/i.test(x.label))?.value ?? "";
const modelOf = (p: { specs?: { label: string; value: string }[] }) => p.specs?.find((x) => x.label.includes("মডেল"))?.value ?? "";
const has = (hay: string, needle: string) => !needle || hay.toLowerCase().includes(needle.toLowerCase());
// বিল্ডের সময় Laravel API চালু না থাকলে/ধীর হলে বিল্ড যেন না ভাঙে — তাই ডিফল্টে পণ্য পেজ প্রথম ভিজিটে তৈরি হয় (ISR, SEO-র জন্য পূর্ণ HTML)।
// বিল্ডেই আগে থেকে বানাতে চাইলে .env এ PREBUILD_PRODUCTS=1 দিন (তখন API চালু থাকতে হবে)।
export async function generateStaticParams() {
  if (process.env.PREBUILD_PRODUCTS !== "1") return [];
  try { return (await getProducts()).slice(0, 200).map((p) => ({ slug: p.id })); } catch { return []; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProduct((await params).slug).catch(() => undefined);
  if (p === undefined) return { title: "পণ্য", robots: { index: false } }; // API সাময়িক বন্ধ — পেজ নিজে এরর দেখাবে
  if (!p) return { title: "পণ্য পাওয়া যায়নি", robots: { index: false } };
  const used = p.condition === "old" && p.product_type !== "digital";
  const brandName = brandOf(p), modelName = modelOf(p);
  // নামে ব্র্যান্ড/মডেল না থাকলে টাইটেলে যোগ হয় — "Samsung Galaxy A55" লিখে সার্চ করলে মিলবে
  const full = [has(p.name, brandName) ? "" : brandName, p.name, has(p.name, modelName) ? "" : modelName].filter(Boolean).join(" ");
  const title = `${full}${used ? " (পুরনো)" : ""} – ${taka(p.price)}`;
  const description = p.product_type === "digital"
    ? `${p.name} এখন মাত্র ${taka(p.price)} টাকায়। ${SITE_NAME}-এ অর্ডার করুন, ফোন/WhatsApp-এ ডেলিভারি।`
    : `${p.name} এখন মাত্র ${taka(p.price)} টাকায়। ${p.shop?.name ?? SITE_NAME}-এ অর্ডার করুন, সারা বাংলাদেশে ডেলিভারি।`;
  // বিবরণ থাকলে তার শুরুটুকু যোগ (গুগলের স্নিপেট ১৬০ অক্ষরের মধ্যে ভালো দেখায়)
  const extra = (p.description ?? "").replace(/\s+/g, " ").trim();
  const raw = extra ? `${full} – ${taka(p.price)}। ${extra}` : "";
  const metaDesc = raw ? (raw.length > 158 ? `${raw.slice(0, 155).replace(/\s+\S*$/, "")}…` : raw) : description;
  const img = imgList(p)[0];
  return {
    title, description: metaDesc, alternates: { canonical: `/products/${p.id}` }, // ?ref= লিংকের ডুপ্লিকেট এড়াতে canonical সবসময় পরিষ্কার URL
    openGraph: { title, description: metaDesc, url: abs(`/products/${p.id}`), type: "website", locale: "bn_BD", siteName: SITE_NAME, images: img.startsWith("http") ? [{ url: img, alt: p.name }] : [{ url: abs("/opengraph-image"), width: 1200, height: 630, alt: p.name }] },
    twitter: { card: "summary_large_image", title, description: metaDesc, images: img.startsWith("http") ? [img] : [abs("/opengraph-image")] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProduct((await params).slug);
  if (p === undefined) { await apiReachable(); return <ApiDown what="পণ্যটি" />; } // API/ডাটাবেস বন্ধ: এরর-স্ক্রিন নয়, ক্যাশও হয় না
  if (!p) notFound();
  const url = abs(`/products/${p.id}`);
  const digital = p.product_type === "digital";
  const inStock = (p.stock ?? 1) > 0;
  const msg = encodeURIComponent(`আমি "${p.name}" (${taka(p.price)}) সম্পর্কে জানতে চাই। ${url}`);
  const bySeller = p.seller && p.seller.id !== "ADMIN";
  const gallery = imgList(p);
  const realPics = gallery.filter((u) => /^https?:/i.test(u));
  const link = p.link && /^https?:\/\//i.test(p.link) ? p.link : null;

  return (
    <>
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "Product", name: p.name, description: (p.description ?? p.name).slice(0, 5000),
          image: realPics.length ? realPics : undefined, sku: p.id, url,
          ...(p.category ? { category: p.category.name } : {}),
          ...(p.colors?.length ? { color: p.colors.join(", ") } : {}),
          ...(p.sizes?.length ? { size: p.sizes.join(", ") } : {}),
          brand: { "@type": "Brand", name: brandOf(p) || (digital ? SITE_NAME : p.shop?.name ?? SITE_NAME) },
          ...(modelOf(p) ? { model: modelOf(p), mpn: modelOf(p) } : {}),
          ...(p.specs?.length ? { additionalProperty: p.specs.slice(0, 20).map((x) => ({ "@type": "PropertyValue", name: x.label, value: x.value })) } : {}),
          ...(p.rating?.count && p.rating.avg ? { aggregateRating: { "@type": "AggregateRating", ratingValue: String(p.rating.avg), reviewCount: String(p.rating.count) } } : {}),
          ...(p.reviews?.length ? { review: p.reviews.map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.author }, reviewRating: { "@type": "Rating", ratingValue: String(r.rating) }, reviewBody: r.body, datePublished: String(r.date).slice(0, 10) })) } : {}),
          offers: {
            "@type": "Offer", url, priceCurrency: "BDT", price: String(p.price),
            priceValidUntil: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
            itemCondition: p.condition === "old" && !digital ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition",
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: SITE_NAME },
            // ডিজিটাল পণ্যে ডেলিভারি চার্জ নেই (ফোন/WhatsApp-এ ডেলিভারি); ভৌত পণ্যে সারা বাংলাদেশে নির্দিষ্ট চার্জ
            ...(digital ? {} : { shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: String(SHIPPING_FEE), currency: "BDT" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "BD" } } }),
          },
        },
        {
          "@context": "https://schema.org", "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") },
            ...(digital ? (p.category ? [{ "@type": "ListItem", position: 2, name: p.category.name, item: abs(`/category/${p.category.id}`) }] : []) : (p.shop?.id ? [{ "@type": "ListItem", position: 2, name: p.shop.name, item: abs(`/shops/${p.shop.id}`) }] : [])),
            { "@type": "ListItem", position: (digital ? p.category : p.shop?.id) ? 3 : 2, name: p.name, item: url },
          ],
        },
      ]} />
      <nav aria-label="breadcrumb" className="muted mb-4 break-words text-sm">
        <Link href="/" className="hover:text-white">হোম</Link> / {digital
          ? (p.category && <Link href={`/category/${p.category.id}`} className="hover:text-white">{p.category.name}</Link>)
          : (p.shop && <Link href={`/shops/${p.shop.id}`} className="hover:text-white">{p.shop.name}</Link>)} / <span className="text-white">{p.name}</span>
      </nav>

      <div className="grid gap-5 md:grid-cols-2 md:gap-8">
        <Gallery images={gallery} alt={p.name} />
            {!digital && <Spin360 images={gallery} alt={p.name} defaultOpen={/জামা|কাপড়|পোশাক|পোষাক|শার্ট|পাঞ্জাবি|শাড়ি|থ্রি পিস|ফ্যাশন|cloth|fashion|dress|shirt|wear/i.test(`${p.category?.name ?? ""} ${p.category?.id ?? ""}`)} />}
        <div className="min-w-0">
          {p.brand && (
            <Link href={`/products?brand=${p.brand.id}${p.category ? `&category=${p.category.id}` : ""}`} className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-3 text-sm font-semibold hover:border-white/30">
              <BrandMark b={p.brand} size={26} />{p.brand.name}
            </Link>
          )}
          <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">{p.name}</h1>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="gold-text text-3xl font-extrabold sm:text-4xl">{taka(p.price)}</span>
            {!!p.old_price && <span className="muted text-lg line-through">{taka(p.old_price)}</span>}
            {!!p.discount && p.discount > 0 && <span className="badge b-red">{p.discount}% ছাড়</span>}
          </p>
          {!!p.rating?.count && <p className="mt-2 flex items-center gap-2 text-sm"><Stars value={p.rating.avg ?? 0} size={16} /><b>{p.rating.avg}</b><span className="muted">({p.rating.count.toLocaleString("bn-BD")}টি রেটিং)</span></p>}
          <p className="mt-2 flex flex-wrap gap-2">
            <span className={`badge ${inStock ? "b-green" : "b-red"}`}>{inStock ? (digital ? "পাওয়া যাচ্ছে" : `স্টকে আছে (${p.stock})`) : "স্টক নেই"}</span>
            {digital ? <span className="badge b-violet">{digitalLabel(p.digital_kind)}</span> : <span className={`badge ${p.condition === "old" ? "b-amber" : "b-blue"}`}>{condLabel(p.condition)} পণ্য</span>}
            {p.category && <Link href={`/category/${p.category.id}`} className="badge b-violet">{p.category.icon} {p.category.name}</Link>}
          </p>

          {/* কে আপলোড করেছে — নাম ও আইডি */}
          <div className="glass mt-5 flex items-center gap-3 rounded-xl p-3 text-sm">
            <Avatar src={p.seller?.avatar} name={p.seller?.name ?? SITE_NAME} size={40} />
            <div className="min-w-0">
              <p className="muted text-xs">আপলোডকারী</p>
              <p className="flex flex-wrap items-center gap-1 font-semibold">{p.seller?.name ?? SITE_NAME} {p.seller?.verified && <VerifiedBadge />} {bySeller && <span className="badge b-violet ml-1">ID: {p.seller!.id}</span>}{bySeller && <Link href={`/store/${p.seller!.id}`} className="badge b-green ml-1 hover:brightness-125">🏪 স্টোর দেখুন</Link>}</p>
            </div>
          </div>

          {p.description && <p className="muted mt-5 whitespace-pre-line leading-7">{p.description}</p>}
          {!!p.specs?.length && (
            <div className="card mt-5 overflow-hidden">
              <h2 className="px-4 pt-3 font-bold">📋 বিস্তারিত তথ্য</h2>
              <dl className="mt-2 divide-y divide-white/5 text-sm">
                {p.specs.map((x, k) => <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-4 py-2.5"><dt className="muted break-words">{x.label}</dt><dd className="break-words font-medium">{x.value}</dd></div>)}
              </dl>
            </div>
          )}
          {p.preview_url && <div className="mt-4"><LivePreview url={p.preview_url} title={p.name} className="btn btn-ghost w-full sm:w-auto" /></div>}
          {digital && (
            <div className="mt-5 rounded-xl border border-violet-400/30 bg-violet-400/5 p-4 text-sm">
              <p className="font-semibold">💻 ডিজিটাল পণ্য — কোনো ডেলিভারি চার্জ নেই</p>
              <p className="muted mt-1">{p.delivery_note || "অর্ডারের পর আমরা আপনার ফোন/WhatsApp-এ যোগাযোগ করে পণ্য ও পেমেন্টের নিয়ম জানিয়ে দেব।"}</p>
            </div>
          )}
          {!!p.reward && p.reward > 0 && (
            <div className="mt-5 rounded-xl border border-[var(--green)]/30 bg-[var(--green)]/5 p-4 text-sm">
              💰 এই পণ্য কিনলে প্রতি পিসে <b className="text-[var(--green)]">{taka(p.reward)}</b> ক্যাশব্যাক পাবেন — অর্ডার সম্পন্ন হলে আপনার ওয়ালেটে জমা হবে এবং চাইলে bKash/Nagad/Rocket-এ তুলতে পারবেন।
            </div>
          )}
          <AddToCart p={{ id: p.id, name: p.name, price: p.price, reward: p.reward, image: p.image, sizes: p.sizes, colors: p.colors, product_type: p.product_type }} disabled={!inStock} />
          <ShareBox path={`/products/${p.id}`} name={p.name} />
          {link && <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost mt-4 w-full sm:w-auto">🔗 পণ্যের লিংক দেখুন</a>}
          <p className="muted mt-5 flex flex-wrap gap-4 text-sm">
            <a className="hover:text-white" href={`https://wa.me/${CONTACT_PHONE}?text=${msg}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp-এ জিজ্ঞাসা করুন</a>
            <Link className="hover:text-white" href="/real_shop">✦ 3D মলে দেখুন</Link>
          </p>
        </div>
      </div>

      <Comments slug={p.id} />

      {!!p.related?.length && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">একই দোকানের <span className="gold-text">আরও পণ্য</span></h2>
          <div className="stagger grid grid-cols-2 gap-4 md:grid-cols-4">{p.related.map((r) => <ProductCard key={r.id} p={{ ...r, shopId: p.shop?.id }} />)}</div>
        </section>
      )}
    </>
  );
}
