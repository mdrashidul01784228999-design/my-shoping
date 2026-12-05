// আপনার বিদ্যমান next.config-এ এই অংশগুলো মিলিয়ে নিন (replace করবেন না, merge করুন)
/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false, // সার্ভার ফিঙ্গারপ্রিন্ট লুকানো
  compress: true,         // gzip/brotli — পেজ স্পিড (Core Web Vitals)
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ] },
      // স্ট্যাটিক ফাইলে লম্বা ক্যাশ
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
    ];
  },
  // www → non-www (বা উল্টো) একটাই ডোমেইন রাখুন, নইলে duplicate content হয়
  // async redirects() { return [{ source: "/:path*", has: [{ type: "host", value: "www.your-domain.com" }], destination: "https://your-domain.com/:path*", permanent: true }]; },
};
export default nextConfig;
