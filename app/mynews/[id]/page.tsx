import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostPage from "@/components/mynews/PostPage";
import JsonLd from "../../seo/JsonLd";
import { abs, breadcrumbLd, SITE_NAME } from "../../seo/site";
import { clip, newsGet } from "@/lib/newsServer";
import { fileUrl, type NewsPost } from "@/lib/mynews";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return { title: "পোস্টটি পাওয়া যায়নি", robots: { index: false } };
  const { data: m, status } = await newsGet<NewsPost>(`/news/${id}`);
  if (!m) return { title: status === 404 ? "পোস্টটি পাওয়া যায়নি" : "মাইনিউজ পোস্ট", robots: { index: false, follow: true } };
  const text = clip(m.body, 60);
  const title = `${m.author.name} এর পোস্ট${text ? " – " + text : ""}`;
  const description = clip(m.body, 155) || `${m.author.name} মাইনিউজে একটি পোস্ট করেছেন।`;
  const img = fileUrl(m.images[0] ?? m.author.avatar) || undefined;
  return {
    title: { absolute: `${title} | ${SITE_NAME}` }, description,
    alternates: { canonical: `/mynews/${id}` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    openGraph: { type: "article", locale: "bn_BD", siteName: SITE_NAME, title, description, url: abs(`/mynews/${id}`), publishedTime: m.created_at, authors: [abs(`/mynews/u/${m.author.id}`)], images: img ? [{ url: img }] : undefined },
    twitter: { card: img ? "summary_large_image" : "summary", title, description, images: img ? [img] : undefined },
  };
}

/** /mynews/{id} — একটি পোস্ট (শেয়ার লিংক); সার্ভারে পোস্টটি HTML হয়ে আসে + SocialMediaPosting স্ট্রাকচার্ড ডেটা */
export default async function MyNewsPostPage({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { data: post, status } = await newsGet<NewsPost>(`/news/${id}`);
  if (!post && status === 404) notFound();
  const ld = post ? [
    breadcrumbLd([{ name: "মাইনিউজ", path: "/mynews" }, { name: `${post.author.name} এর পোস্ট`, path: `/mynews/${id}` }]),
    {
      "@context": "https://schema.org", "@type": "SocialMediaPosting", "@id": abs(`/mynews/${id}`), url: abs(`/mynews/${id}`), inLanguage: "bn-BD",
      headline: clip(post.body, 100) || `${post.author.name} এর পোস্ট`, articleBody: post.body ?? undefined, datePublished: post.created_at,
      author: { "@type": "Person", name: post.author.name, url: abs(`/mynews/u/${post.author.id}`) },
      image: post.images.length ? post.images.map(fileUrl) : undefined,
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: abs("/") },
      interactionStatistic: [
        { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: post.likes },
        { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: post.comments },
        { "@type": "InteractionCounter", interactionType: "https://schema.org/ShareAction", userInteractionCount: post.shares },
        { "@type": "InteractionCounter", interactionType: "https://schema.org/ViewAction", userInteractionCount: post.views },
      ],
    },
  ] : null;
  return (
    <>
      {ld && <JsonLd data={ld} />}
      <PostPage id={Number(id)} initial={post} />
    </>
  );
}
