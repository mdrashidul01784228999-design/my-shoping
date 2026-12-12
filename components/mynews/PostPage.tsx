"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/Providers";
import { api } from "@/lib/client";
import type { NewsLive, NewsPost } from "@/lib/mynews";
import PostCard from "./PostCard";

/** একটি পোস্টের নিজস্ব পেজ (শেয়ার লিংক) — কমেন্ট খোলা অবস্থায়, সংখ্যা রিয়েলটাইমে বদলায় */
export default function PostPage({ id, initial = null }: { id: number; initial?: NewsPost | null }) {
  const { user } = useAuth();
  const router = useRouter();
  const uid = user?.id ?? "";
  const [post, setPost] = useState<NewsPost | null>(initial);
  const [err, setErr] = useState("");

  useEffect(() => {
    let off = false;
    api<NewsPost>(`/news/${id}`, { silent: true }).then((p) => { if (!off) setPost(p); }).catch((e) => { if (!off) setErr((e as Error).message); });
    return () => { off = true; };
  }, [id, uid]);

  // রিয়েলটাইম সংখ্যা; পোস্ট মুছে/লুকিয়ে ফেললে এখানেও "পাওয়া যায়নি" দেখায়
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      api<NewsLive>(`/news/live?ids=${id}`, { silent: true }).then((r) => {
        if (r.gone.includes(id)) { setPost(null); setErr("gone"); return; }
        const s = r.stats[String(id)];
        if (s) setPost((x) => (x ? { ...x, ...s } : x));
      }).catch(() => {});
    };
    const t = setInterval(tick, 6000);
    return () => clearInterval(t);
  }, [id]);

  const patch = useCallback((_: number, p: Partial<NewsPost>) => setPost((x) => (x ? { ...x, ...p } : x)), []);
  const patchAuthor = useCallback((aid: string, p: { subscribed: boolean; subscribers: number }) => setPost((x) => (x && x.author.id === aid ? { ...x, author: { ...x.author, ...p } } : x)), []);

  return (
    <div className="mn-feed">
      <Link href="/mynews" className="mn-btn mn-btn-sm justify-self-start">← সব পোস্ট</Link>
      {!post && !err && <div className="mn-skel" />}
      {err && <p role="alert" className="mn-empty">😔 পোস্টটি পাওয়া যায়নি (মুছে ফেলা হয়েছে হতে পারে)।<br /><Link href="/mynews" className="mn-btn mn-btn-gold mn-btn-sm mt-3">মাইনিউজে যান</Link></p>}
      {post && <div className="mn-wrap"><PostCard post={post} me={user ?? null} onPatch={patch} onDelete={() => router.push("/mynews")} onAuthor={patchAuthor} startOpen /></div>}
    </div>
  );
}
