import type { MetadataRoute } from "next";
import { SITE_NAME } from "./seo/site";

/** ফোনে "হোম স্ক্রিনে যোগ করুন" দিলে সত্যিকারের অ্যাপের মতো ফুল-স্ক্রিনে খোলে */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "My Shopings",
    description: "ফিজিক্যাল, ডিজিটাল, পুরনো ও AI প্যাকেজ — ক্যাশব্যাক ও রেফার বোনাসসহ অনলাইন শপিং",
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "bn",
    dir: "ltr",
    categories: ["shopping", "business"],
    shortcuts: [
      { name: "সব পণ্য", short_name: "পণ্য", url: "/products", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "3D মল", short_name: "3D মল", url: "/real_shop", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "আমার কার্ট", short_name: "কার্ট", url: "/cart", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    background_color: "#07070d",
    theme_color: "#07070d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
