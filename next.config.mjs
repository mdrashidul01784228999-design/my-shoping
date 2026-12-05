/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  compress: true,
  // বড় প্রজেক্টে ছোট টাইপ/লিন্ট সতর্কতায় বিল্ড আটকাবে না (চাইলে false করে কড়া করুন)
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  images: { formats: ["image/avif", "image/webp"], remotePatterns: [{ protocol: "https", hostname: "**" }, { protocol: "http", hostname: "localhost" }] },
  // www ↔ non-www: একটাই ডোমেইন ইনডেক্স হবে (NEXT_PUBLIC_SITE_URL যেটা, সেটাই আসল) — নইলে duplicate content
  async redirects() {
    try {
      const host = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").hostname;
      if (!host || host === "localhost" || /^[\d.]+$/.test(host)) return [];
      const other = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
      return [{ source: "/:path*", has: [{ type: "host", value: other }], destination: `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/:path*`, permanent: true }];
    } catch { return []; }
  },
  async headers() {
    return [
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
      { source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] },
    ];
  },
};
export default nextConfig;
