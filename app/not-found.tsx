import type { Metadata } from "next";
import Link from "next/link";

// ৪০৪ পেজ ইনডেক্স হবে না; ব্যবহারকারীকে কাজের লিংক দেখানো হয় (bounce কমে)
export const metadata: Metadata = { title: "পেজটি পাওয়া যায়নি", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold">404</p>
      <h1 className="mt-3 text-2xl font-bold">দুঃখিত, পেজটি খুঁজে পাওয়া যায়নি</h1>
      <p className="mt-2 text-sm opacity-70">লিংকটি ভুল হতে পারে বা পেজটি সরিয়ে ফেলা হয়েছে।</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-gold">হোমে ফিরুন</Link>
        <Link href="/products" className="btn">সব পণ্য দেখুন</Link>
        <Link href="/real_shop" className="btn">3D মল</Link>
      </div>
    </main>
  );
}
