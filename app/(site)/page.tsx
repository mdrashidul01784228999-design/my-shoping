import type { Metadata } from "next";
import Link from "next/link";
import InfiniteGrid from "@/components/InfiniteGrid";
import ProductCard from "@/components/ProductCard";
import Tilt from "@/components/Tilt";
import { getCategories, getProducts, getProductsPage, getShops } from "@/lib/api";
import JsonLd from "../seo/JsonLd";
import { abs, SITE_DESC, SITE_NAME, SITE_TAGLINE } from "../seo/site";

export const revalidate = 300; // ৫ মিনিট পরপর নতুন ডেটা (ISR)

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} – ${SITE_TAGLINE}` },
  description: SITE_DESC,
  alternates: { canonical: "/", languages: { "bn-BD": "/", "x-default": "/" } },
  openGraph: { type: "website", locale: "bn_BD", siteName: SITE_NAME, url: abs("/"), title: SITE_NAME, description: SITE_DESC },
};

export default async function Home() {
  // হোম পেজ অ্যাডমিন নিয়ন্ত্রণ করে: বাছাই করা পণ্য (admin → হোম পেজ), দেখানো ক্যাটাগরি ও তাদের ক্রম
  const [shops, picked, feed, categories] = await Promise.all([getShops(), getProducts("?featured=1&per_page=12"), getProductsPage("per_page=12&sort=newest"), getCategories()]);
  const featured = (picked.length ? picked : feed.products).slice(0, 8);
  const homeCats = categories.filter((c) => (c.count ?? 0) > 0 && c.show_home !== false); // খালি বা অ্যাডমিনের লুকানো ক্যাটাগরি নয়

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org", "@type": "ItemList", name: "নতুন পণ্য",
          itemListElement: featured.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/products/${p.id}`), name: p.name })),
        }}
      />

      <section className="card relative overflow-hidden px-6 py-12 md:px-12 md:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl" />
        <p className="badge b-amber relative">✦ প্রিমিয়াম শপিং অভিজ্ঞতা</p>
        <h1 className="relative mt-4 max-w-3xl text-3xl font-extrabold leading-tight md:text-5xl">
          <span className="gold-text">{SITE_NAME}</span> – অনলাইন শপ ও <span className="grad-text">3D ভার্চুয়াল শপিং মল</span>
        </h1>
        <p className="muted relative mt-4 max-w-2xl leading-7">{SITE_DESC}</p>
        <div className="relative mt-7 flex flex-wrap gap-3">
          <Link href="/products" className="btn btn-gold">এখনই কিনুন →</Link>
          <Link href="/real_shop" className="btn">✦ 3D মলে ঘুরুন</Link>
          <Link href="/games" className="btn">🎮 গেম খেলুন</Link>
          <Link href="/register" className="btn btn-ghost">ক্যাশব্যাক পেতে রেজিস্ট্রেশন</Link>
        </div>
        <div className="relative mt-10 grid max-w-2xl grid-cols-3 gap-3 text-center text-xs">
          {[["🚚", "সারা দেশে ডেলিভারি"], ["💵", "ক্যাশ অন ডেলিভারি"], ["💰", "প্রতি পিসে ক্যাশব্যাক"]].map(([i, t]) => (
            <div key={t} className="glass rounded-xl p-3"><div className="text-xl">{i}</div><div className="muted mt-1">{t}</div></div>
          ))}
        </div>
      </section>

      {/* গেম: খেলুন, পয়েন্ট জমান, রাত ১২টার পর টাকা (গেম ওয়ালেটে আলাদা) */}
      <section className="mt-10">
        <Link href="/games" className="card card-hover relative flex flex-wrap items-center justify-between gap-4 overflow-hidden p-6">
          <span className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/25 blur-3xl" />
          <div className="relative">
            <h2 className="text-xl font-bold">🎮 <span className="gold-text">গেম খেলুন</span>, পয়েন্ট জমান</h2>
            <p className="muted mt-2 text-sm leading-7">গেম খেললেই পয়েন্ট জমে। রাত ১২টার পর পয়েন্ট টাকা হয়ে আপনার আলাদা গেম ওয়ালেটে যোগ হয় — প্রতি পয়েন্ট ২০ পয়সা (রেট মাঝে মাঝে কম-বেশি হয়)।</p>
          </div>
          <span className="btn btn-gold relative">এখনই খেলুন →</span>
        </Link>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold"><span className="gold-text">ক্যাটাগরি</span> অনুযায়ী কিনুন</h2>
        <p className="muted mb-5 mt-1 text-sm">ধাপ ১: ক্যাটাগরি বেছে নিন → ধাপ ২: ব্র্যান্ড/কোম্পানি → ধাপ ৩: পণ্য দেখুন ও কিনুন</p>
        <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">
          {homeCats.map((c) => (
            <Link key={c.id} href={`/category/${c.id}`} title={`${c.name} ক্যাটাগরি`}>
              <Tilt className="p-5 text-center">
                <div className="pop text-4xl">{c.icon}</div>
                <h3 className="pop-sm mt-2 font-bold">{c.name}</h3>
                <p className="muted text-xs">{(c.count ?? 0).toLocaleString("bn-BD")}টি পণ্য</p>
              </Tilt>
            </Link>
          ))}
        </div>
      </section>

      {/* নতুন-পুরনো ও ডিজিটাল হাব — গুগলের জন্য শক্তিশালী ইন্টারনাল লিংক */}
      <section className="mt-14 grid gap-4 md:grid-cols-2">
        <Link href="/digital" className="card card-hover p-6">
          <h2 className="text-xl font-bold">💻 <span className="gold-text">ডিজিটাল পণ্য</span></h2>
          <p className="muted mt-2 text-sm leading-7">AI প্যাকেজ (Gemini, Claude, ChatGPT), রেডিমেড মোবাইল অ্যাপ, ওয়েবসাইট ও সফটওয়্যার — ডেলিভারি চার্জ ছাড়া।</p>
        </Link>
        <Link href="/used" className="card card-hover p-6">
          <h2 className="text-xl font-bold">♻️ <span className="gold-text">পুরনো পণ্য</span> কেনাবেচা</h2>
          <p className="muted mt-2 text-sm leading-7">ব্যবহৃত ফোন, জামা-কাপড়, গ্যাজেট ও আরও অনেক কিছু কম দামে কিনুন — বিক্রেতার নাম ও আইডিসহ।</p>
        </Link>
      </section>

      <section id="shops" className="mt-14">
        <h2 className="mb-5 text-2xl font-bold">আমাদের <span className="gold-text">দোকানসমূহ</span></h2>
        <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">
          {shops.map((s) => (
            <Link key={s.id} href={`/shops/${s.id}`} title={`${s.name} – ${s.subtitle ?? ""}`} className="card card-hover relative overflow-hidden p-5">
              <span className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-40 blur-2xl" style={{ background: s.accent ?? "#7c3aed" }} />
              <span className="mb-3 block h-1 w-10 rounded-full" style={{ background: s.accent ?? "#7c3aed" }} />
              <h3 className="font-bold">{s.name}</h3>
              <p className="muted mt-1 text-xs">{s.subtitle}</p>
            </Link>
          ))}
        </div>
      </section>

      {picked.length > 0 && (
        <section className="mt-14" aria-label="বাছাই করা পণ্য">
          <h2 className="mb-5 text-2xl font-bold">⭐ বাছাই করা <span className="gold-text">পণ্য</span></h2>
          <div className="stagger grid grid-cols-2 gap-4 md:grid-cols-4">
            {picked.slice(0, 8).map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}
          </div>
        </section>
      )}

      <section className="mt-14">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-2xl font-bold">নতুন <span className="gold-text">পণ্য</span></h2>
          <Link href="/products?sort=price_asc" className="text-sm text-[var(--gold)] hover:underline">কম দামের পণ্য →</Link>
        </div>
        {feed.products.length ? (
          // নিচে স্ক্রল করলেই পরের পণ্য নিজে নিজে লোড হয়
          <InfiniteGrid initial={feed.products} meta={feed.meta} qs="per_page=12&sort=newest" basePath="/products" keep={{}} />
        ) : <p className="muted">এই মুহূর্তে পণ্য লোড করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।</p>}
      </section>

      <section className="card mt-14 grid gap-6 p-8 md:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold">কেন <span className="gold-text">My Shopings</span>?</h2>
          <p className="muted mt-3 text-sm leading-7">ফ্যাশন, স্মার্ট ডিভাইস, হোম ডেকর ও গ্রোসারি — সবকিছু এক জায়গায়। চাইলে সাধারণ ওয়েবসাইটে দ্রুত কিনুন, অথবা <Link className="text-[var(--gold)] underline" href="/real_shop">3D ভার্চুয়াল মলে</Link> ঘুরে দোকানে ঢুকে পণ্য দেখুন।</p>
        </div>
        <div className="rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold)]/5 p-5">
          <h3 className="font-bold text-[var(--gold-2)]">কিনুন, ক্যাশব্যাক পান, টাকা তুলুন</h3>
          <p className="muted mt-2 text-sm leading-7">রেজিস্ট্রেশন করে পণ্য কিনুন। অর্ডার সম্পন্ন হলে প্রতি পিসে নির্ধারিত ক্যাশব্যাক সরাসরি আপনার ওয়ালেটে জমা হবে — যা আপনি bKash, Nagad বা Rocket-এ তুলতে পারবেন।</p>
          <Link href="/register" className="btn btn-gold mt-4">এখনই রেজিস্ট্রেশন করুন</Link>
        </div>
      </section>
    </>
  );
}
