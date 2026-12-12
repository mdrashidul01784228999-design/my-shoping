import Link from "next/link";
import { fileUrl, type NewsPost } from "@/lib/mynews";
import { timeAgo } from "@/lib/mynews";

/**
 * সার্চ ইঞ্জিন ও ধীর নেটওয়ার্কের জন্য সার্ভারে তৈরি পোস্ট-তালিকা (সাধারণ HTML লিংকসহ)।
 * ক্লায়েন্টের Feed লোড হওয়ার আগে এটিই দেখায় — পরে লাইভ ফিড এর জায়গা নেয়। কোনো hook নেই (Server Component)।
 */
export default function SeoFeed({ posts, heading }: { posts: NewsPost[]; heading?: string }) {
  if (!posts.length) return <div className="mn-skel" />;
  return (
    <div className="mn-feed" aria-label={heading ?? "সাম্প্রতিক পোস্ট"}>
      {posts.map((p) => {
        const text = (p.body ?? "").trim();
        return (
          <article key={p.id} className="mn-card" itemScope itemType="https://schema.org/SocialMediaPosting">
            <div className="mn-head">
              <div className="min-w-0 flex-1">
                <Link href={`/mynews/u/${p.author.id}`} className="mn-name" itemProp="author">{p.author.name}</Link>
                <p className="mn-time"><time dateTime={p.created_at} itemProp="datePublished">{timeAgo(p.created_at)}</time></p>
              </div>
            </div>
            {text && <p className="mn-body" itemProp="articleBody">{text.length > 400 ? text.slice(0, 400) + "…" : text}</p>}
            {p.images[0] && (
              <div className="mn-imgs n1"><span>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={fileUrl(p.images[0])} alt={`${p.author.name} এর পোস্টের ছবি`} loading="lazy" /></span></div>
            )}
            <p className="mn-stats"><span>👁️ {p.views}</span><span>👍 {p.likes}</span><span>💬 {p.comments}</span>
              <Link href={`/mynews/${p.id}`} className="mn-more ml-auto" itemProp="url">পুরো পোস্ট দেখুন →</Link></p>
          </article>
        );
      })}
    </div>
  );
}
