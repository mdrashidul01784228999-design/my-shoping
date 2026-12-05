// আপনার বিদ্যমান next.config-এ মিলিয়ে নিন (rewrites অংশটাই আসল)
const API = (process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000")
  .replace(/\/$/, "")
  .replace("//localhost", "//127.0.0.1"); // Node 18+ এ localhost IPv6 ধরে, php artisan serve IPv4 তে চলে

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  compress: true,
  async rewrites() {
    // Laravel /storage ছবি same-origin দিয়ে আসবে (CORS লাগবে না)
    return [{ source: "/storage/:path*", destination: `${API}/storage/:path*` }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ] },
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
    ];
  },
};
export default nextConfig;
