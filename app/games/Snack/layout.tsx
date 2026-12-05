import type { Metadata } from "next";
import SeoContent from "../../seo/SeoContent";
import JsonLd from "../../seo/JsonLd";
import { abs, SITE_NAME } from "../../seo/site";

const title = "ক্লাসিক স্নেক গেম অনলাইনে ফ্রি খেলুন | My Shopings";
const description = "সবার প্রিয় ক্লাসিক স্নেক গেম এখন নতুন রূপে। ব্রাউজারে ফ্রি খেলুন, হাই স্কোর ধরে রাখুন।";
const path = "/games/Snack";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: abs(path) },
  openGraph: { title, description, url: abs(path), type: "website", locale: "bn_BD", siteName: SITE_NAME, images: [{ url: abs("/opengraph-image"), width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: [abs("/opengraph-image")] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "VideoGame",
            name: title,
            description,
            url: abs(path),
            inLanguage: "bn-BD",
            genre: "Arcade",
            gamePlatform: "Web browser",
            applicationCategory: "Game",
            offers: { "@type": "Offer", price: "0", priceCurrency: "BDT" },
            isAccessibleForFree: true,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") },
              { "@type": "ListItem", position: 2, name: "স্নেক গেম", item: abs(path) },
            ],
          },
        ]}
      />
      <h1 className="sr-only">{title}</h1>
      {children}
      <SeoContent path={path} />
    </>
  );
}
