"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { api } from "@/lib/client";
import type { User } from "@/lib/format";
import { bn, seenText, type NewsAuthorInfo } from "@/lib/mynews";
import AvDot from "./Presence";
import SubscribeButton from "./SubscribeButton";

/** একজনের প্রোফাইল-কার্ড: নাম, ভেরিফাইড, সাবস্ক্রাইবার, পোস্ট/ভিউ সংখ্যা, সাবস্ক্রাইব বাটন (রিয়েলটাইম) */
export default function ProfileHead({ id, me, sync }: { id: string; me: User | null; sync?: { id: string; subscribed: boolean; subscribers: number } | null }) {
  const [a, setA] = useState<NewsAuthorInfo | null>(null);
  const [err, setErr] = useState(false);
  const uid = me?.id ?? "";

  useEffect(() => {
    let off = false;
    setErr(false); // অন্য প্রোফাইলে গেলে আগের "পাওয়া যায়নি" মুছে যায়
    const load = () => api<NewsAuthorInfo>(`/news/author/${id}`, { silent: true }).then((r) => { if (!off) { setA(r); setErr(false); } }).catch(() => { if (!off) setErr(true); });
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20000);
    return () => { off = true; clearInterval(t); };
  }, [id, uid]);

  // ফিডের কার্ড থেকে সাবস্ক্রাইব চাপলে এখানেও সঙ্গে সঙ্গে বদলায়
  useEffect(() => { if (sync && sync.id === id) setA((x) => (x ? { ...x, subscribed: sync.subscribed, subscribers: sync.subscribers } : x)); }, [sync, id]);

  if (err) return <p role="alert" className="mn-empty">😔 এই অ্যাকাউন্টটি পাওয়া যায়নি।</p>;
  if (!a) return <div className="mn-skel" />;
  const tiles = [["📝", "পোস্ট", a.posts], ["👁️", "ভিউ", a.views], ["👍", "রিঅ্যাকশন", a.likes], ["🔔", "সাবস্ক্রাইবার", a.subscribers]] as const;
  return (
    <section className="mn-prof" aria-label={`${a.name} এর প্রোফাইল`}>
      <AvDot online={a.online}><div className="mn-prof-av"><Avatar src={a.avatar} name={a.name} size={88} /></div></AvDot>
      <h1 className="mt-3 inline-flex items-center gap-2 text-xl font-extrabold">{a.name}{a.verified && <VerifiedBadge />}</h1>
      <p className={`mn-status ${a.online ? "on" : ""}`}>{a.mine ? "আপনি" : seenText(a.online, a.last_seen)}</p>
      <p className="mn-time">আইডি: {a.id}{a.joined ? ` · যোগ দিয়েছেন ${new Date(a.joined).toLocaleDateString("bn-BD", { month: "long", year: "numeric" })}` : ""}</p>
      <dl className="mn-tiles mt-4">
        {tiles.map(([i, l, v]) => (<div key={l} className="mn-tile"><dt>{i} {l}</dt><dd>{bn(v)}</dd></div>))}
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {a.mine ? <span className="mn-chip">এটি আপনার প্রোফাইল</span> : <SubscribeButton big author={a} me={me} onChange={(_, p) => setA((x) => (x ? { ...x, ...p } : x))} />}
        {!a.mine && me && <Link href={`/mynews/chat/${a.id}`} className="mn-btn mn-btn-sm">💬 মেসেজ</Link>}
      </div>
    </section>
  );
}
