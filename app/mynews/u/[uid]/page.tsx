import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Feed from "@/components/mynews/Feed";
import SeoFeed from "@/components/mynews/SeoFeed";
import JsonLd from "../../../seo/JsonLd";
import { abs, breadcrumbLd, SITE_NAME } from "../../../seo/site";
import { newsGet } from "@/lib/newsServer";
import { fileUrl, type NewsAuthorInfo, type NewsPost } from "@/lib/mynews";

type Props = { params: Promise<{ uid: string }> };
export const revalidate = 60;
const okId = (u: string) => /^[A-Za-z0-9]{2,20}$/.test(u);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { uid } = await params;
  if (!okId(uid)) return { title: "প্রোফাইল পাওয়া যায়নি", robots: { index: false } };
  const { data: a, status } = await newsGet<NewsAuthorInfo>(`/news/author/${uid.toUpperCase()}`);
  if (!a) return { title: status === 404 ? "প্রোফাইল পাওয়া যায়নি" : "মাইনিউজ প্রোফাইল", robots: { index: false, follow: true } };
  const title = `${a.name} – মাইনিউজ প্রোফাইল`;
  const description = `${a.name} এর ${a.posts}টি পোস্ট, ${a.subscribers} জন সাবস্ক্রাইবার। মাইনিউজে সাবস্ক্রাইব করে পোস্ট ও আপডেট দেখুন।`;
  return {
    title: { absolute: `${title} | ${SITE_NAME}` }, description,
    alternates: { canonical: `/mynews/u/${a.id}` },
    robots: a.posts > 0 ? { index: true, follow: true } : { index: false, follow: true }, // পোস্ট না থাকলে পাতলা পেজ ইনডেক্স হয় না
    openGraph: { type: "profile", locale: "bn_BD", siteName: SITE_NAME, title, description, url: abs(`/mynews/u/${a.id}`), images: a.avatar ? [{ url: fileUrl(a.avatar) }] : undefined },
    twitter: { card: "summary", title, description, images: a.avatar ? [fileUrl(a.avatar)] : undefined },
  };
}

/** /mynews/u/{ইউজার আইডি} — একজনের প্রোফাইল (সাবস্ক্রাইব বাটন + তার সব পোস্ট); সার্ভারে প্রথম ১০টি পোস্ট HTML হয়ে আসে */
export default async function MyNewsProfilePage({ params }: Props) {
  const { uid } = await params;
  if (!okId(uid)) notFound();
  const id = uid.toUpperCase();
  const [{ data: a, status }, { data: list }] = await Promise.all([newsGet<NewsAuthorInfo>(`/news/author/${id}`), newsGet<{ posts: NewsPost[] }>(`/news?user=${id}&limit=10`)]);
  if (!a && status === 404) notFound();
  const posts = list?.posts ?? [];
  const ld = a ? [
    breadcrumbLd([{ name: "মাইনিউজ", path: "/mynews" }, { name: a.name, path: `/mynews/u/${a.id}` }]),
    {
      "@context": "https://schema.org", "@type": "ProfilePage", url: abs(`/mynews/u/${a.id}`), inLanguage: "bn-BD",
      mainEntity: {
        "@type": "Person", name: a.name, identifier: a.id, url: abs(`/mynews/u/${a.id}`), image: a.avatar ? fileUrl(a.avatar) : undefined,
        interactionStatistic: [{ "@type": "InteractionCounter", interactionType: "https://schema.org/FollowAction", userInteractionCount: a.subscribers }],
      },
    },
  ] : null;
  return (
    <>
      {ld && <JsonLd data={ld} />}
      {a && <h1 className="sr-only">{a.name} – মাইনিউজ প্রোফাইল</h1>}
      <Suspense fallback={<SeoFeed posts={posts} heading={a ? `${a.name} এর পোস্ট` : undefined} />}><Feed forUser={id} /></Suspense>
    </>
  );
}
