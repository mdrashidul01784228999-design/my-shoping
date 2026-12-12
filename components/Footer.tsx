import Link from "next/link";
import LiveCount from "./LiveCount";
import GuideLink from "./GuideLink";
import { SITE_NAME, SITE_TAGLINE } from "@/app/seo/site";

export default function Footer() {
  return (
    <footer className="mt-16">
      <div className="glow-line" />
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm">
        <p className="text-lg font-bold"><span className="gold-text">My</span> <span className="grad-text">Shopings</span></p>
        <p className="muted mt-1">{SITE_TAGLINE}</p>
        <nav aria-label="ফুটার মেনু" className="mt-4 flex flex-wrap gap-5 muted">
          <Link href="/products" className="hover:text-white">সব পণ্য</Link>
          <Link href="/digital" className="hover:text-white">ডিজিটাল পণ্য</Link>
          <Link href="/used" className="hover:text-white">পুরনো পণ্য</Link>
          <Link href="/real_shop" className="hover:text-white">3D ভার্চুয়াল মল</Link>
          <Link href="/register" className="hover:text-white">কিনুন, ক্যাশব্যাক পান ও টাকা তুলুন</Link>
          <GuideLink />
          <Link href="/settings" className="hover:text-white">সেটিংস ও থিম</Link>
          <Link href="/sitemap.xml" className="hover:text-white">সাইটম্যাপ</Link>
          <Link href="/about-us" className="hover:text-white">আমাদের সম্পর্কে</Link>
          <Link href="/contact-us" className="hover:text-white">যোগাযোগ করুন</Link>
          <Link href="/privacy-policy" className="hover:text-white">প্রাইভেসি পলিসি</Link>
          <Link href="/terms-and-conditions" className="hover:text-white">শর্তাবলি</Link>
        </nav>
        <LiveCount />
        <p className="muted mt-4 text-xs">© {new Date().getFullYear()} {SITE_NAME}। সর্বস্বত্ব সংরক্ষিত।</p>
      </div>
    </footer>
  );
}
