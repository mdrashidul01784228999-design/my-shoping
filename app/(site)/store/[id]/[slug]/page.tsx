import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ApiDown from "@/components/ApiDown";

import { getLanding, apiReachable } from "@/lib/api";
import LandingPage, { generateMetadata as lpMeta } from "@/app/lp/[slug]/page";

export const revalidate = 15;
type Props = { params: Promise<{ id: string; slug: string }> };

/** ইউজারের নিজের লিংকে ল্যান্ডিং পেজ: /store/U10005/পণ্য-লিংক — শুধু ওই ইউজারেরই পেজ খোলে */
const owns = async ({ params }: Props) => {
  const { id, slug } = await params;
  const d = await getLanding(slug);
  return d && d.seller?.id?.toUpperCase() === id.toUpperCase() ? slug : null;
};

export async function generateMetadata(p: Props): Promise<Metadata> {
  const slug = await owns(p);
  if (!slug) return { title: "পেজটি পাওয়া যায়নি", robots: { index: false } };
  const m = await lpMeta({ params: Promise.resolve({ slug }) });
  return { ...m, alternates: { canonical: `/lp/${slug}` } }; // ডুপ্লিকেট কনটেন্ট এড়াতে মূল লিংকই ইনডেক্স হবে
}

export default async function UserLandingPage(p: Props) {
  const slug = await owns(p);
  if (!slug) { if (await apiReachable()) notFound(); return <ApiDown what="পেজটি" />; }
  return LandingPage({ params: Promise.resolve({ slug }) });
}
