import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApiDown from "@/components/ApiDown";

import { BrandMark } from "@/components/BrandGrid";
import Gallery from "@/components/Gallery";
import Tilt from "@/components/Tilt";
import Product3D from "@/components/landing/Product3D";
import OfferBanner from "@/components/landing/OfferBanner";
import LivePreview from "@/components/LivePreview";
import Confetti from "@/components/landing/Confetti";
import { resolveDesign, resolveShape, resolveTheme, themeStyle } from "@/lib/landingThemes";
import { VerifiedBadge } from "@/components/Avatar";
import JsonLd from "../../seo/JsonLd";
import { abs, SITE_NAME } from "../../seo/site";
import { getLanding, imgList, taka, apiReachable } from "@/lib/api";
import { fallbackImg } from "@/lib/product";
import OrderForm from "./OrderForm";

export const revalidate = 15;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = await getLanding(slug);
  if (!d) return { title: "পেজটি পাওয়া যায়নি", robots: { index: false } };
  const title = d.landing.headline || d.product.name;
  const description = d.landing.subheadline || (d.product.description ?? "").slice(0, 150) || `${d.product.name} — এখনই অর্ডার করুন, ক্যাশ অন ডেলিভারি।`;
  const img = imgList(d.product)[0];
  const unique = !!(d.landing.headline || d.landing.features.length); // নিজস্ব লেখা না থাকলে পণ্যের পেজই ইনডেক্স হবে (ডুপ্লিকেট কনটেন্ট এড়াতে)
  return { title, description, alternates: { canonical: unique ? `/lp/${slug}` : `/products/${d.product.id}` }, openGraph: { title, description, url: abs(`/lp/${slug}`), images: img ? [{ url: img }] : undefined } };
}

/** পণ্যের ল্যান্ডিং পেজ — Header/Footer ছাড়া, পুরো মনোযোগ অর্ডারে */
export default async function LandingPage({ params }: Props) {
  const { slug } = await params;
  const d = await getLanding(slug);
  if (!d) { if (await apiReachable()) notFound(); return <ApiDown what="পেজটি" />; }
  const { landing: L, product: p, seller, shipping } = d;
  const th = resolveTheme(L.theme, L.color);
  const c = th.a;
  const shape = resolveShape(L.shape, th);
  const ds = resolveDesign(L.design);
  const center = ds.layout === "center";
  const endsMs = L.offer_ends_at ? new Date(L.offer_ends_at).getTime() : 0;
  const offerOn = !!(L.offer_title || endsMs) && (!endsMs || endsMs > Date.now());
  const images = imgList(p);
  const gallery = images.length ? images : [fallbackImg({ name: p.name, color: p.color })];
  const digital = p.product_type === "digital";
  const cta = L.cta_text || "অর্ডার করুন";
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const low = !digital && (p.stock ?? 0) > 0 && (p.stock ?? 0) <= 10;
  const wa = L.whatsapp ? `https://wa.me/88${L.whatsapp}?text=${encodeURIComponent(`আসসালামু আলাইকুম, "${p.name}" সম্পর্কে জানতে চাই।`)}` : "";
  const trust = digital ? ["📩 ফোন/WhatsApp-এ ডেলিভারি", "⚡ দ্রুত সাপোর্ট", "💵 ক্যাশ অন ডেলিভারি"] : ["🚚 সারা দেশে ডেলিভারি", "💵 ক্যাশ অন ডেলিভারি", "✅ হাতে পেয়ে টাকা দিন"];

  return (
    <div className="lp-root min-h-screen pb-24 md:pb-10" style={themeStyle(th)} data-bg={ds.bg} data-card={ds.card} data-btn={ds.btn} data-font={ds.font}>
      {ds.confetti && <Confetti colors={[th.a, th.b, th.c, "#ffffff"]} />}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: p.name, image: images, description: p.description ?? undefined, brand: p.brand?.name ?? p.specs?.find((x) => /ব্র্যান্ড|brand/i.test(x.label))?.value, offers: { "@type": "Offer", priceCurrency: "BDT", price: p.price, availability: digital || (p.stock ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: abs(`/lp/${slug}`) } }} />

      {offerOn && <div className="lp-ticker" aria-hidden><span>🎉 {L.offer_title || "স্পেশাল অফার চলছে"} {off > 0 ? `• ${off.toLocaleString("bn-BD")}% ছাড় ` : ""}• ক্যাশ অন ডেলিভারি • সারা দেশে ডেলিভারি 🚚 &nbsp;&nbsp;&nbsp; 🎉 {L.offer_title || "স্পেশাল অফার চলছে"} • এখনই অর্ডার করুন 🛒</span></div>}

      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-bold"><span className="truncate">{seller?.name ?? SITE_NAME}</span>{seller?.verified && <VerifiedBadge />}</span>
        {seller && <Link href={`/store/${seller.id}`} className="btn btn-ghost btn-sm shrink-0">🏪 আরও পণ্য</Link>}
      </header>

      <main className="relative mx-auto max-w-5xl space-y-6 px-4">
        <span className="lp-blob -left-24 top-10 h-64 w-64" style={{ background: th.a }} aria-hidden />
        <span className="lp-blob -right-20 top-72 h-56 w-56" style={{ background: th.c, animationDelay: "-3s" }} aria-hidden />

        <section className={`relative grid gap-5 ${center ? "mx-auto max-w-2xl" : "md:grid-cols-2 md:items-start"}`}>
          <div className={ds.layout === "reverse" ? "md:order-2" : ""}><Tilt className="!border-0 !bg-transparent !p-0 !shadow-none"><Gallery images={gallery} alt={p.name} /></Tilt></div>
          <div className={`space-y-3 ${center ? "text-center [&_ul]:justify-center [&_div]:justify-center" : ""}`}>
            {p.brand && <span className="lp-pill inline-flex items-center gap-2 py-1 pl-1 pr-3 text-sm font-semibold"><BrandMark b={p.brand} size={24} />{p.brand.name}</span>}
            <h1 className="lp-grad-text text-balance text-3xl font-extrabold leading-tight md:text-4xl">{L.headline || p.name}</h1>
            {(L.subheadline || L.headline) && <p className="muted text-base leading-7">{L.subheadline || p.name}</p>}
            <div className="flex flex-wrap items-end gap-3">
              <span className="text-4xl font-extrabold">{taka(p.price)}</span>
              {off > 0 && <><s className="muted text-lg">{taka(p.old_price!)}</s><span className="rounded-full px-3 py-1 text-sm font-extrabold" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.c})`, color: th.on }}>{off.toLocaleString("bn-BD")}% ছাড়</span></>}
            </div>
            {low && <p className="inline-block rounded-full bg-red-500/15 px-3 py-1 text-sm font-bold text-red-500">🔥 মাত্র {p.stock!.toLocaleString("bn-BD")}টি বাকি!</p>}
            <ul className="flex flex-wrap gap-2 text-xs font-semibold">{trust.map((t) => <li key={t} className="lp-pill px-3 py-1.5">{t}</li>)}</ul>
            <div className="flex flex-wrap gap-2 pt-1">
              <a href="#order" className="lp-btn rounded-2xl px-7 py-3.5 text-lg font-extrabold transition hover:-translate-y-0.5">🛒 {cta}</a>
              {p.preview_url && <LivePreview url={p.preview_url} title={p.name} />}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-ghost !h-auto !rounded-2xl !px-5">💬 WhatsApp</a>}
            </div>
          </div>
        </section>

        {offerOn && <OfferBanner title={L.offer_title} endsAt={L.offer_ends_at} off={off} price={taka(p.price)} oldPrice={off > 0 ? taka(p.old_price!) : undefined} />}

        {shape !== "off" && (
          <section aria-label="৩ডি ভিউ" className="lp-card relative overflow-hidden">
            <div className="absolute left-4 top-3 z-10"><h2 className="text-lg font-extrabold">🧊 ৩ডি ভিউ</h2><p className="muted text-xs">ডানে-বামে টেনে ঘুরিয়ে দেখুন 👆</p></div>
            <span className="absolute bottom-3 right-3 z-10 rounded-full px-4 py-1.5 text-lg font-extrabold" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.b})`, color: th.on }}>{taka(p.price)}</span>
            <Product3D shape={shape} colors={{ a: th.a, b: th.b, c: th.c }} label={`${p.name} — ৩ডি আকৃতি`} />
          </section>
        )}

        {L.features.length > 0 && (
          <section aria-label="বিশেষত্ব">
            <h2 className="mb-3 text-xl font-extrabold">✨ কেন কিনবেন?</h2>
            <ul className="grid gap-3 sm:grid-cols-2">{L.features.map((f, i) => { const k = [th.a, th.b, th.c][i % 3]; return <li key={i} className="lp-card flex items-start gap-3 p-4" style={{ background: `linear-gradient(135deg, ${k}22, var(--lp-surface))` }}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ background: k, color: "#fff" }}>✓</span><span className="font-semibold leading-6">{f}</span></li>; })}</ul>
          </section>
        )}

        {!!p.specs?.length && (
          <section aria-label="স্পেসিফিকেশন" className="lp-card p-4">
            <h2 className="mb-3 text-xl font-extrabold">📋 স্পেসিফিকেশন</h2>
            <dl className="grid gap-x-6 sm:grid-cols-2">{p.specs.map((s) => <div key={s.label} className="flex justify-between gap-3 border-b py-2 text-sm" style={{ borderColor: "var(--lp-line)" }}><dt className="muted">{s.label}</dt><dd className="text-right font-semibold">{s.value}</dd></div>)}</dl>
          </section>
        )}

        {p.description && <section className="lp-card p-4"><h2 className="mb-2 text-xl font-extrabold">📝 বিবরণ</h2><p className="whitespace-pre-line break-words leading-7">{p.description}</p></section>}

        <section id="order" className="scroll-mt-4 rounded-3xl border p-5 shadow-2xl" style={{ borderColor: `${th.a}66`, background: `linear-gradient(160deg, ${th.a}22, ${th.c}14, var(--lp-surface))` }}>
          <h2 className="mb-4 text-center text-2xl font-extrabold">📦 এখনই অর্ডার করুন</h2>
          <div className="mx-auto max-w-md">
            <OrderForm slug={slug} productName={p.name} price={p.price} shipping={shipping} digital={digital} stock={p.stock ?? 0} sizes={p.sizes ?? []} colors={p.colors ?? []} color={c} colorB={th.b} onColor={th.on} whatsapp={L.whatsapp} cta={cta} />
          </div>
        </section>
      </main>

      <footer className="muted mt-8 text-center text-xs">© {SITE_NAME} · নিরাপদ অর্ডার</footer>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur md:hidden" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))", borderColor: "var(--lp-line)", background: th.dark ? "rgba(7,7,13,.92)" : "rgba(255,255,255,.92)" }}>
        <span className="text-xl font-extrabold">{taka(p.price)}</span>
        <a href="#order" className="lp-btn rounded-xl px-6 py-2.5 font-extrabold">🛒 {cta}</a>
      </div>
    </div>
  );
}
