import type { MetadataRoute } from "next";
import { abs } from "./seo/site";

/** গুগল শুধু কাজের পেজ ক্রল করবে — অ্যাডমিন, কার্ট, লগইন, অ্যাকাউন্ট ও API নয় */
export default function robots(): MetadataRoute.Robots {
  return {
    // /api/media ও /storage ছবি গুগল-ইমেজে আসার জন্য খোলা (বাকি /api/ বন্ধ)
    rules: [{ userAgent: "*", allow: ["/", "/api/media/", "/storage/"], disallow: [
      "/api/", "/admin", "/cart", "/account", "/login", "/register",
      // মাইনিউজ: ব্যক্তিগত পেজ (চ্যাট, সেটিংস) ও ট্যাব/শীটের ডুপ্লিকেট URL বন্ধ; পোস্ট ও প্রোফাইল খোলা
      "/mynews/chat", "/mynews/settings", "/mynews?*v=", "/mynews?*compose=",
      // ফিল্টার/সর্টের ডুপ্লিকেট URL ক্রল না করতে (ব্র্যান্ড ও পৃষ্ঠা-নম্বর খোলা থাকে)
      "/*?*sort=", "/*?*all=", "/*?*in_stock=", "/*?*min=", "/*?*max=", "/*?*q=", "/*?*condition=", "/*?*type=",
    ] }],
    sitemap: abs("/sitemap.xml"),
    host: abs("/"),
  };
}
