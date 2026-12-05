import type { Metadata } from "next";
import { Suspense } from "react";
import Feed from "@/components/mynews/Feed";
import SeoFeed from "@/components/mynews/SeoFeed";
import JsonLd from "../seo/JsonLd";
import { abs, breadcrumbLd, SITE_NAME } from "../seo/site";
import { newsGet } from "@/lib/newsServer";
import type { NewsPost } from "@/lib/mynews";

export const revalidate = 60;

const TITLE = "মাইনিউজ – পোস্ট করুন, শেয়ার করুন, মেসেজ করুন ও পয়েন্ট আয় করুন";
const DESC = "মাইনিউজে ছবি ও লেখা পোস্ট করুন, রিঅ্যাক্ট-কমেন্ট-শেয়ার করুন, পছন্দের অ্যাকাউন্ট সাবস্ক্রাইব করে মেসেঞ্জারে কথা বলুন। কেউ আপনার পোস্ট দেখলে পয়েন্ট পাবেন, রোজ কথা বললে মাস শেষে টাকা।";

export const metadata: Metadata = {
  title: { absolute: `মাইনিউজ | ${SITE_NAME}` },
  description: DESC,
  keywords: ["মাইনিউজ", "বাংলা সোশ্যাল", "পোস্ট করে আয়", "মেসেঞ্জার", "সাবস্ক্রাইব", "বাংলাদেশ নিউজ ফিড"],
  alternates: { canonical: "/mynews" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { type: "website", locale: "bn_BD", siteName: SITE_NAME, url: abs("/mynews"), title: TITLE, description: DESC },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

/** /mynews — ফেসবুকের মতো ফিড (১০টি করে, স্ক্রলে অটো লোড)। সার্ভারে প্রথম ১০টি পোস্ট HTML হয়ে আসে (SEO + দ্রুত প্রথম দৃশ্য) */
export default async function MyNewsPage() {
  const { data } = await newsGet<{ posts: NewsPost[] }>("/news?limit=10", 60);
  const posts = data?.posts ?? [];
  const ld = [
    breadcrumbLd([{ name: "মাইনিউজ", path: "/mynews" }]),
    {
      "@context": "https://schema.org", "@type": "CollectionPage", name: "মাইনিউজ", url: abs("/mynews"), description: DESC, inLanguage: "bn-BD",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: abs("/") },
      mainEntity: { "@type": "ItemList", itemListElement: posts.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/mynews/${p.id}`), name: `${p.author.name} এর পোস্ট` })) },
    },
  ];
  return (
    <>
      <JsonLd data={ld} />
      <h1 className="sr-only">মাইনিউজ – সাম্প্রতিক পোস্ট</h1>
      <Suspense fallback={<SeoFeed posts={posts} />}><Feed /></Suspense>
    </>
  );
}
