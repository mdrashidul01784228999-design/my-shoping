"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/lib/client";
import { buzz, play } from "@/lib/mnSound";
import type { User } from "@/lib/format";
import { toast } from "@/lib/toast";
import { bn, type NewsAuthor } from "@/lib/mynews";

/** 🔔 সাবস্ক্রাইব / ✓ সাবস্ক্রাইবড — প্রতিটি অ্যাকাউন্টের জন্য (নিজের অ্যাকাউন্টে দেখায় না) */
export default function SubscribeButton({ author, me, onChange, big = false }: { author: NewsAuthor; me: User | null; onChange?: (id: string, p: { subscribed: boolean; subscribers: number }) => void; big?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (me && me.id === author.id) return null;
  const on = !!author.subscribed;

  const click = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!me) { toast.info("সাবস্ক্রাইব করতে লগইন করুন"); router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
    if (busy) return;
    setBusy(true);
    const was = on, n = author.subscribers ?? 0;
    onChange?.(author.id, { subscribed: !was, subscribers: Math.max(0, n + (was ? -1 : 1)) }); // সঙ্গে সঙ্গে দেখায়
    try {
      const r = await post<{ subscribed: boolean; subscribers: number }>(`/news/subscribe/${author.id}`, undefined, { silent: true });
      onChange?.(author.id, r);
      if (r.subscribed) play("sub"); else play("pop");
      buzz(15);
      toast.success(r.subscribed ? `${author.name}-কে সাবস্ক্রাইব করেছেন 🔔` : "সাবস্ক্রাইব বাতিল হয়েছে");
    } catch (x) { onChange?.(author.id, { subscribed: was, subscribers: n }); toast.error((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <button type="button" onClick={click} disabled={busy} aria-pressed={on}
      className={`mn-sub ${on ? "on" : ""} ${big ? "big" : ""}`} title={author.subscribers != null ? `${bn(author.subscribers)} জন সাবস্ক্রাইবার` : undefined}>
      {on ? "✓ সাবস্ক্রাইবড" : "🔔 সাবস্ক্রাইব"}
    </button>
  );
}
