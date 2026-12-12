"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Gallery from "@/components/Gallery";
import { useAuth } from "@/components/Providers";
import { api } from "@/lib/client";
import { imgList, taka, type Product } from "@/lib/product";
import { PRODUCT_STATUS } from "@/lib/format";

type Mine = Product & { status?: string; is_active?: boolean };

/**
 * ৪০৪ (পণ্য পাবলিকে নেই)। কিন্তু পণ্যটি যদি লগইন করা ইউজারের নিজের হয় (অনুমোদনের অপেক্ষায়/লুকানো/বাতিল) —
 * বা ইউজার অ্যাডমিন হন — তাহলে এখানেই প্রিভিউ দেখায়। বাকিদের জন্য সাধারণ "পাওয়া যায়নি" (HTTP স্ট্যাটাস ৪০৪ই থাকে)।
 */
export default function ProductNotFound() {
  const slug = decodeURIComponent((usePathname() || "").split("/").filter(Boolean).pop() ?? "");
  const { user, loading } = useAuth();
  const [mine, setMine] = useState<Mine | null>(null);

  useEffect(() => {
    if (loading || !user || !slug) return;
    api<Mine>(`/my/products/${encodeURIComponent(slug)}`, { silent: true }).then(setMine).catch(() => setMine(null));
  }, [loading, user, slug]);

  if (mine) {
    const st = PRODUCT_STATUS[mine.status ?? "pending"];
    const why = mine.status === "pending" ? "অ্যাডমিন অনুমোদন দিলে পণ্যটি সবার জন্য লাইভ হবে।"
      : mine.status === "rejected" ? "অ্যাডমিন পণ্যটি বাতিল করেছেন — সম্পাদনা করে আবার জমা দিন।"
      : mine.is_active === false ? "পণ্যটি আপনি লুকিয়ে রেখেছেন — \"আমার পণ্য\" থেকে দেখানোর জন্য চালু করুন।" : "";
    return (
      <div>
        <div className="mb-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm">
          <p className="font-bold">👁️ প্রিভিউ — এই পণ্য এখন পাবলিকে দেখা যাচ্ছে না <span className={`badge ml-1 ${st?.cls ?? ""}`}>{st?.label ?? mine.status}</span></p>
          {why && <p className="muted mt-1">{why}</p>}
          <div className="mt-2 flex flex-wrap gap-2"><Link className="btn btn-sm" href="/account?tab=products">✏️ আমার পণ্য</Link></div>
        </div>
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <Gallery images={imgList(mine)} alt={mine.name} />
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">{mine.name}</h1>
            <p className="gold-text mt-3 text-3xl font-extrabold sm:text-4xl">{taka(mine.price)}</p>
            <p className="muted mt-2 text-sm">স্টক: {mine.stock ?? "—"}{mine.category ? ` · ${mine.category.icon ?? ""} ${mine.category.name}` : ""}</p>
            {mine.description && <p className="muted mt-5 whitespace-pre-line leading-7">{mine.description}</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold">404</p>
      <h1 className="mt-3 text-2xl font-bold">পণ্যটি পাওয়া যায়নি</h1>
      <p className="mt-2 text-sm opacity-70">পণ্যটি মুছে গেছে, লুকানো আছে, বা এখনও অ্যাডমিনের অনুমোদন পায়নি। আপনি পণ্যের মালিক হলে লগইন করে আবার খুলুন।</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!loading && !user && <Link href={`/login?next=/products/${encodeURIComponent(slug)}`} className="btn">লগইন</Link>}
        <Link href="/products" className="btn btn-gold">সব পণ্য দেখুন</Link>
        <Link href="/" className="btn">হোম</Link>
      </div>
    </main>
  );
}
