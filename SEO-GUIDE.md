# SEO সেটআপ গাইড (My Shopings)

## কোডে যা সেট করা আছে
| বিষয় | কোথায় |
|---|---|
| Title template, description, keywords, robots, OG/Twitter | `app/layout.tsx` |
| Canonical (প্রতি পেজ, পেজিনেশনসহ) | প্রতিটি `page.tsx` / `layout.tsx`, helper: `app/seo/site.ts` |
| hreflang (bn-BD) | হোম পেজ |
| Sitemap (ক্যাটাগরি, দোকান, পণ্য) | `app/sitemap.ts` |
| robots.txt | `app/robots.ts` |
| JSON-LD: Organization, WebSite+SearchAction, Product+Offer, BreadcrumbList, CollectionPage, ItemList, FAQPage, WebApplication | `app/seo/*` ও পেজগুলো |
| noindex: ফিল্টার/সার্চ, login, register, cart, account, admin, 404 | সংশ্লিষ্ট লেআউট/পেজ |
| OG image | `app/opengraph-image.tsx` |
| PWA manifest | `app/manifest.ts` |
| 404 পেজ | `app/not-found.tsx` |

## ডিপ্লয়ের পরে করণীয়
1. `.env`-এ `.env.example`-এর সব মান বসান (বিশেষ করে `NEXT_PUBLIC_SITE_URL`)।
2. Google Search Console → Property যোগ → verification → `https://your-domain.com/sitemap.xml` Submit।
3. Bing Webmaster Tools-এ Search Console থেকে Import করুন।
4. Rich Results Test (search.google.com/test/rich-results) দিয়ে হোম, একটি পণ্য ও একটি ক্যাটাগরি পেজ টেস্ট করুন।
5. PageSpeed Insights চালিয়ে LCP/CLS দেখুন; `next.config.seo.example.mjs` থেকে headers/compress মিলিয়ে নিন।
6. Google Business Profile ও সোশ্যাল পেজ বানিয়ে `NEXT_PUBLIC_SOCIALS`-এ লিংক দিন।

## র‍্যাংকিংয়ের জন্য কনটেন্ট
- প্রতি পণ্যে ইউনিক নাম ও কমপক্ষে ২–৩ লাইনের বিবরণ দিন (admin থেকে)।
- প্রতি পণ্যে আসল ছবি দিন (SVG ফলব্যাক নয়)।
- ক্যাটাগরি ও দোকানের বিবরণ লিখুন।
- ভালো কনটেন্টের জন্য ব্লগ/গাইড পেজ যোগ করলে অর্গানিক ট্রাফিক বাড়ে।
