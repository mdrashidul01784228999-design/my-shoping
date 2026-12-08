import type { Metadata } from "next";
import Link from "next/link";
import InfiniteGrid from "@/components/InfiniteGrid";
import UnreadBanner from "@/components/UnreadBanner";
import GameCoinCard from "@/components/home/GameCoinCard";
import HeroSlider from "@/components/home/HeroSlider";
import ShopCard from "@/components/home/ShopCard";
import { fixUrl, getCategories, getProducts, getProductsPage, getShops, getSliders } from "@/lib/api";
import JsonLd from "../seo/JsonLd";
import { abs, SITE_DESC, SITE_NAME, SITE_TAGLINE } from "../seo/site";

export const revalidate = 300; // ৫ মিনিট পরপর নতুন ডেটা (ISR)

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} – ${SITE_TAGLINE}` },
  description: SITE_DESC,
  alternates: { canonical: "/", languages: { "bn-BD": "/", "x-default": "/" } },
  openGraph: { type: "website", locale: "bn_BD", siteName: SITE_NAME, url: abs("/"), title: SITE_NAME, description: SITE_DESC },
};

const FEATURES = [
  ["🚚", "Fast Delivery", "All Over Bangladesh"],
  ["🛡️", "Secure Payment", "100% Secure"],
  ["🔄", "Easy Return", "7 Days Return"],
  ["🎧", "24/7 Support", "We're Here to Help"],
] as const;

export default async function Home() {
  // হোম পেজ অ্যাডমিন নিয়ন্ত্রণ করে: স্লাইডার ছবি (admin → হোম স্লাইডার), বাছাই করা পণ্য (admin → হোম পেজ), দেখানো ক্যাটাগরি ও তাদের ক্রম
  const [shops, picked, feed, categories, sliders] = await Promise.all([
    getShops(), getProducts("?featured=1&per_page=12"), getProductsPage("per_page=12&sort=newest"), getCategories(), getSliders(),
  ]);
  const popular = (picked.length ? picked : feed.products).slice(0, 8);
  const visibleCats = categories.filter((c) => c.show_home !== false);
  const homeCats = visibleCats.filter((c) => (c.count ?? 0) > 0); // খালি ক্যাটাগরি গ্রিডে নয়
  const sideCats = visibleCats.slice(0, 8);
  const slides = sliders.map((s) => ({ ...s, image: fixUrl(s.image) })).filter((s) => !!s.image);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org", "@type": "ItemList", name: "নতুন পণ্য",
          itemListElement: popular.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/products/${p.id}`), name: p.name })),
        }}
      />

      <UnreadBanner />

      {/* হিরো: ডেস্কটপে বাঁয়ে ক্যাটাগরি, ডানে স্লাইডার; মোবাইলে ক্যাটাগরির গোল আইকন সারি + স্লাইডার */}
      <div className="sh-hero">
        <aside className="sh-side" aria-label="ক্যাটাগরি">
          {sideCats.map((c) => (
            <Link key={c.id} href={`/category/${c.id}`} title={`${c.name} ক্যাটাগরি`}><span className="ic" aria-hidden>{c.icon || "🛍️"}</span>{c.name}</Link>
          ))}
          <Link href="/products" className="more"><span><span className="ic" aria-hidden>▦</span> More Categories</span><span aria-hidden>›</span></Link>
        </aside>
        <div className="sh-hero-r">
          <nav className="sh-chips" aria-label="ক্যাটাগরি">
            {visibleCats.slice(0, 12).map((c) => (
              <Link key={c.id} href={`/category/${c.id}`}><span aria-hidden>{c.icon || "🛍️"}</span><em>{c.name}</em></Link>
            ))}
          </nav>
          <HeroSlider slides={slides} />
        </div>
      </div>

      <section className="sh-feat" aria-label="আমাদের সুবিধা">
        {FEATURES.map(([i, t, s]) => (
          <div key={t}><span className="fi" aria-hidden>{i}</span><span><b>{t}</b><small>{s}</small></span></div>
        ))}
      </section>

      <section className="sh-sec" aria-label="জনপ্রিয় পণ্য">
        <div className="sh-h">
          <h2><span className="st" aria-hidden>★</span> Popular Products</h2>
          <Link href="/products">View All →</Link>
        </div>
        {popular.length ? (
          <div className="sh-pop">
            <div className="sh-grid">{popular.map((p, i) => <ShopCard key={p.id} p={p} priority={i < 4} />)}</div>
            <aside className="sh-offer" aria-label="স্পেশাল অফার">
              <span className="gift" aria-hidden>🎁</span>
              <h3>Special Offer!</h3>
              <p>আজই কিনুন<br />পান আকর্ষণীয় ছাড়!</p>
              <Link href="/products?deals=1">Shop Now →</Link>
            </aside>
          </div>
        ) : <p className="muted">এই মুহূর্তে পণ্য লোড করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।</p>}
      </section>

      {/* গেম: খেলুন, কয়েন জমান, রাত ১২টার পর টাকা (গেম ওয়ালেটে আলাদা) */}
      <div className="sh-sec"><GameCoinCard /></div>

      {homeCats.length > 0 && (
        <section className="sh-sec">
          <div className="sh-h"><h2>ক্যাটাগরি অনুযায়ী <em>কিনুন</em></h2></div>
          <p className="sh-sub">ধাপ ১: ক্যাটাগরি বেছে নিন → ধাপ ২: ব্র্যান্ড/কোম্পানি → ধাপ ৩: পণ্য দেখুন ও কিনুন</p>
          <div className="sh-cats">
            {homeCats.map((c) => (
              <Link key={c.id} href={`/category/${c.id}`} title={`${c.name} ক্যাটাগরি`} className="sh-cat">
                <span className="e" aria-hidden>{c.icon || "🛍️"}</span>
                <b>{c.name}</b>
                <small>{(c.count ?? 0).toLocaleString("bn-BD")}টি পণ্য</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* নতুন-পুরনো ও ডিজিটাল হাব — গুগলের জন্য শক্তিশালী ইন্টারনাল লিংক */}
      <section className="sh-sec sh-hubs">
        <Link href="/digital" className="sh-hub">
          <h3>💻 <em>ডিজিটাল পণ্য</em></h3>
          <p>AI প্যাকেজ (Gemini, Claude, ChatGPT), রেডিমেড মোবাইল অ্যাপ, ওয়েবসাইট ও সফটওয়্যার — ডেলিভারি চার্জ ছাড়া।</p>
        </Link>
        <Link href="/used" className="sh-hub">
          <h3>♻️ <em>পুরনো পণ্য</em> কেনাবেচা</h3>
          <p>ব্যবহৃত ফোন, জামা-কাপড়, গ্যাজেট ও আরও অনেক কিছু কম দামে কিনুন — বিক্রেতার নাম ও আইডিসহ।</p>
        </Link>
      </section>

      {shops.length > 0 && (
        <section id="shops" className="sh-sec">
          <div className="sh-h"><h2>আমাদের <em>দোকানসমূহ</em></h2><Link href="/real_shop">✦ 3D মলে ঘুরুন →</Link></div>
          <div className="sh-shops">
            {shops.map((s) => (
              <Link key={s.id} href={`/shops/${s.id}`} title={`${s.name} – ${s.subtitle ?? ""}`} className="sh-shop" style={{ "--a": s.accent ?? "#7c3aed" } as React.CSSProperties}>
                <i /><b>{s.name}</b><small>{s.subtitle}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="sh-sec">
        <div className="sh-h">
          <h2>নতুন <em>পণ্য</em></h2>
          <Link href="/products?sort=price_asc">কম দামের পণ্য →</Link>
        </div>
        {feed.products.length ? (
          // নিচে স্ক্রল করলেই পরের পণ্য নিজে নিজে লোড হয়
          <InfiniteGrid initial={feed.products} meta={feed.meta} qs="per_page=12&sort=newest" basePath="/products" keep={{}} variant="shop" />
        ) : <p className="muted">এই মুহূর্তে পণ্য লোড করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।</p>}
      </section>

      <section className="sh-sec sh-why">
        <div>
          <h2>কেন <em>My Shopings</em>?</h2>
          <p>ফ্যাশন, স্মার্ট ডিভাইস, হোম ডেকর ও গ্রোসারি — সবকিছু এক জায়গায়। চাইলে সাধারণ ওয়েবসাইটে দ্রুত কিনুন, অথবা <Link href="/real_shop">3D ভার্চুয়াল মলে</Link> ঘুরে দোকানে ঢুকে পণ্য দেখুন।</p>
        </div>
        <div className="box">
          <h3>কিনুন, ক্যাশব্যাক পান, টাকা তুলুন</h3>
          <p>রেজিস্ট্রেশন করে পণ্য কিনুন। অর্ডার সম্পন্ন হলে প্রতি পিসে নির্ধারিত ক্যাশব্যাক সরাসরি আপনার ওয়ালেটে জমা হবে — যা আপনি bKash, Nagad বা Rocket-এ তুলতে পারবেন।</p>
          <Link href="/register" className="btn btn-gold" style={{ marginTop: 14 }}>এখনই রেজিস্ট্রেশন করুন</Link>
        </div>
      </section>
    </>
  );
}
