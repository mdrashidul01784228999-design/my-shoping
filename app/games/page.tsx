import React from 'react';
import Snackes from './Home';
import { Metadata } from 'next';
import JsonLd from '../seo/JsonLd';
import { abs, SITE_NAME } from '../seo/site';

// SEO: /games পেজের টাইটেল-বর্ণনা, canonical ও স্ট্রাকচার্ড ডেটা (ডোমেইন NEXT_PUBLIC_SITE_URL থেকে আসে)
const title = 'অনলাইন গেম ফ্রি খেলুন – পয়েন্ট জমান, টাকা জিতুন | My Shopings';
const description = 'ব্রাউজারেই ফ্রি অনলাইন গেম খেলুন — 3D রানার, স্নেক, স্পেস শুটার, প্রশ্নোত্তর ও আরও অনেক গেম। খেললে পয়েন্ট জমে, রাত ১২টার পর পয়েন্ট টাকা হয়ে গেম ওয়ালেটে যোগ হয়। মোবাইল ও পিসিতে চলে।';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  keywords: 'অনলাইন গেম, ফ্রি গেম, ব্রাউজার গেম, বাংলা গেম, গেম খেলে টাকা আয়, 3D গেম, স্নেক গেম, শুটিং গেম, My Shopings গেমস',
  authors: [{ name: SITE_NAME }],
  alternates: { canonical: abs('/games') },
  openGraph: {
    title,
    description,
    url: abs('/games'),
    siteName: SITE_NAME,
    images: [{ url: abs('/opengraph-image'), width: 1200, height: 630, alt: 'My Shopings – অনলাইন গেমস' }],
    locale: 'bn_BD',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title, description, images: [abs('/opengraph-image')] },
};

// গুগলের ইনডেক্স-যোগ্য গেমগুলোর তালিকা (ItemList) — নতুন গেম যোগ করলে এখানে ও app/sitemap.ts এ যোগ করুন
const GAMES = [
  { name: "3D রানার গেম অনলাইনে খেলুন – ফ্রি ব্রাউজার গেম", path: "/games/Jam" },
  { name: "ক্লাসিক স্নেক গেম অনলাইনে ফ্রি খেলুন", path: "/games/Snack" },
  { name: "নাম্বার রানার গেম – দৌড়ে প্রশ্নের উত্তর দিন ও কয়েন জিতুন", path: "/games/number" },
  { name: "প্রশ্নোত্তর গেম – সঠিক উত্তর দিয়ে কয়েন জিতুন", path: "/games/qs" },
  { name: "নিও সিটি – ওপেন ওয়ার্ল্ড 3D গেম অনলাইনে ফ্রি খেলুন", path: "/games/real" },
  { name: "Bengal Mission – অ্যাকশন শুটার গেম অনলাইনে ফ্রি খেলুন", path: "/games/shoter" },
  { name: "Galaxy Arcade – স্পেস শুটিং গেম অনলাইনে ফ্রি খেলুন", path: "/games/sky" }
];

export default function Page() {
  return (
    <>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url: abs('/games'), inLanguage: 'bn-BD',
            isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: abs('/') },
          },
          {
            '@context': 'https://schema.org', '@type': 'ItemList', name: 'অনলাইন গেমের তালিকা',
            itemListElement: GAMES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: abs(g.path) })),
          },
          {
            '@context': 'https://schema.org', '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'হোম', item: abs('/') },
              { '@type': 'ListItem', position: 2, name: 'গেমস', item: abs('/games') },
            ],
          },
        ]}
      />
      {/* গেমের মূল কম্পোনেন্ট */}
      <h1 className="sr-only">অনলাইন গেম ফ্রি খেলুন – পয়েন্ট জমান, টাকা জিতুন – My Shopings</h1>
      <Snackes />
      <nav className="sr-only" aria-label="গেমের তালিকা">
        <ul>
          {GAMES.map((g) => (<li key={g.path}><a href={g.path}>{g.name}</a></li>))}
        </ul>
      </nav>
    </>
  );
}

/* ===== আগের page.tsx (ব্যাকআপ, v12 SEO আপডেটের আগের কোড) =====
import React from 'react';
import Snackes from './Home';
import { Metadata } from 'next';

// ১. সার্চ ইঞ্জিন র‍্যাংকিং এবং সোশ্যাল শেয়ারিংয়ের জন্য SEO মেটাডাটা সেটআপ
// এই অংশটি "use client" ফাইলের বাইরে, আপনার page.tsx বা layout.tsx ফাইলে থাকবে।



export const metadata: Metadata = {
  alternates: { canonical: "https://my-shopings.com/games" },
  title: 'সব ক্যাটাগরি একসাথে | My Shopings',
  description: 'জনপ্রিয় অনলাইন গেমস, প্রিমিয়াম শপিং, আকর্ষণীয় গিফট কার্ড এবং ভাইরাল ট্রেন্ডস কালেকশন পাবেন এক জায়গায়। এখনই এক্সপ্লোর করুন!',
  keywords: 'অনলাইন গেমস, প্রিমিয়াম শপিং, গিফট কার্ড, ট্রেন্ডিং ডিলস, ক্লাসিক স্নেক, এরিনা গেমস',
  authors: [{ name: 'My Shopings' }],
  
  // Facebook / LinkedIn Social Share (Open Graph)
  openGraph: {
    title: 'সব ক্যাটাগরি একসাথে | My Shopings',
    description: 'গেমস, শপিং, এবং গিফট কার্ডের সেরা প্রিমিয়াম কালেকশন এখন লাইভ।',
    url: 'https://my-shopings.com/games',
    siteName: 'My Shopings',
    images: [
      {
        url: 'https://my-shopings.com/opengraph-image', // আপনার প্রমোশনাল ব্যানারের লিংক
        width: 1200,
        height: 630,
        alt: 'My Shopings – সব ক্যাটাগরি',
      },
    ],
    locale: 'bn_BD',
    type: 'website',
  },

  // Twitter Social Share Card
  twitter: {
    card: 'summary_large_image',
    title: 'সব ক্যাটাগরি একসাথে | My Shopings',
    description: 'সেরা ক্যাটাগরি বেছে নিন এবং প্রিমিয়াম নেভিগেশন এক্সপেরিয়েন্স উপভোগ করুন।',
    images: ['https://my-shopings.com/opengraph-image'],
  },
};
// ২. কম্পোনেন্টের নাম বড় হাতের অক্ষরে (Capitalized 'Page') করা হয়েছে
export default function Page() {
  return (
    <>
      {/* গেমের মূল কম্পোনেন্ট * /}
      <h1 className="sr-only">অনলাইন গেমস, শপিং ও গিফট কার্ড – My Shopings</h1>
      <Snackes />
    </>
  );
}

/* ===== SEO UPDATE BACKUP: নিচের মূল লাইনগুলো SEO আপডেটে বদলানো হয়েছে (ব্যাকআপ হিসেবে রাখা) =====
    url: 'https://yourwebsite.com/categories',
        url: 'https://yourwebsite.com/og-banner.jpg', // আপনার প্রমোশনাল ব্যানারের লিংক
    images: ['https://yourwebsite.com/og-banner.jpg'],
===== END BACKUP ===== * /

===== END BACKUP ===== */
