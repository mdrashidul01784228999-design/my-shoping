import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali } from "@/lib/fonts";
import "./globals.css";
import Providers from "@/components/Providers";
import Tracker from "@/components/Tracker";
import UiProvider from "@/components/UiSettings";
import AppEffects from "@/components/AppEffects";
import FirstVisitGuide from "@/components/FirstVisitGuide";
import NotifyCenter from "@/components/NotifyCenter";
import CallProvider from "@/components/call/CallProvider";
import PushBanner from "@/components/PushBanner";
import JsonLd from "./seo/JsonLd";
import { abs, CONTACT_PHONE, SITE_DESC, SITE_NAME, SITE_TAGLINE, SITE_URL, SOCIALS } from "./seo/site";

const API_ORIGIN = (() => { try { return process.env.NEXT_PUBLIC_API_BASE ? new URL(process.env.NEXT_PUBLIC_API_BASE).origin : ""; } catch { return ""; } })();
const font = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap", variable: "--font-bn" });

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#07070d", colorScheme: "dark", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} – ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESC,
  applicationName: SITE_NAME,
  category: "shopping",
  formatDetection: { telephone: false, email: false, address: false }, // ফোন নম্বর নিজে নিজে লিংক হয়ে ডিজাইন না ভাঙে
  other: { "mobile-web-app-capable": "yes", "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    shortcut: "/favicon.png",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  keywords: ["অনলাইন শপিং বাংলাদেশ", "পুরনো পণ্য কেনাবেচা", "ইউজড পণ্য", "AI প্যাকেজ", "Gemini প্যাকেজ", "Claude প্যাকেজ", "রেডিমেড ওয়েবসাইট", "রেডিমেড মোবাইল অ্যাপ", "রেডিমেড সফটওয়্যার", "3D শপিং মল", "ক্যাশব্যাক", "My Shopings"],
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { type: "website", locale: "bn_BD", siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESC },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESC },
  // Google Search Console যাচাই কোড .env-এ দিন
  // Bing Webmaster কোডও দিতে পারেন (NEXT_PUBLIC_BING_VERIFICATION)
  verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION || "WN8_x_NlytB-J_eido9JXqqlchSudKC4OPbV7FoRbXY", other: process.env.NEXT_PUBLIC_BING_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_VERIFICATION } : undefined },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={font.variable} data-theme="gold" data-font="noto" data-fx="on" data-motion="on" data-grid="2" data-density="cozy" data-corners="round" data-nav="on" suppressHydrationWarning>
      <head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700;900&family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@400;500;600;700;800&family=Poppins:wght@400;500;600;700;800&family=Baloo+Da+2:wght@400;500;600;700;800&family=Creepster&family=Bangers&display=swap" />{API_ORIGIN && <link rel="preconnect" href={API_ORIGIN} crossOrigin="anonymous" />}<script dangerouslySetInnerHTML={{ __html: "(function(){try{var s=JSON.parse(localStorage.getItem('ms-ui')||'{}'),d=document.documentElement,r=matchMedia('(prefers-reduced-motion: reduce)').matches;d.dataset.theme=s.theme||'gold';d.dataset.text=s.text||'md';d.dataset.font=s.font||'noto';d.dataset.grid=s.grid||'2';d.dataset.density=s.density||'cozy';d.dataset.corners=s.corners||'round';d.dataset.nav=s.nav===false?'off':'on';d.dataset.fx=(s.fx3d===false||(r&&s.fx3d===undefined))?'off':'on';d.dataset.motion=(s.motion===false||(r&&s.motion===undefined))?'off':'on';}catch(e){}})();" }} /></head>
      <body className="antialiased">
        <JsonLd
          data={[
            {
              "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: abs("/"), logo: abs("/icon.png"),
              ...(SOCIALS.length ? { sameAs: SOCIALS } : {}),
              ...(/^8801\d{9}$/.test(CONTACT_PHONE) ? { contactPoint: { "@type": "ContactPoint", telephone: `+${CONTACT_PHONE}`, contactType: "customer service", areaServed: "BD", availableLanguage: ["bn", "en"] } } : {}),
            },
            {
              "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: abs("/"), inLanguage: "bn-BD",
              potentialAction: { "@type": "SearchAction", target: `${abs("/products")}?q={search_term_string}`, "query-input": "required name=search_term_string" },
            },
          ]}
        />
        <Providers>
          <UiProvider>
            <Tracker />
            <AppEffects />
            <CallProvider>{children}</CallProvider>
            <FirstVisitGuide />
            <NotifyCenter />
            <PushBanner />
          </UiProvider>
        </Providers>
      </body>
    </html>
  );
}
