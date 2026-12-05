"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { api, del, post } from "@/lib/client";
import type { User } from "@/lib/format";
import { toast } from "@/lib/toast";
import { timeAgo, type NewsComment } from "@/lib/mynews";

/** কমেন্ট + রিপ্লাই: কে কমেন্ট করেছে (নাম-ছবি-ভেরিফাইড) দেখা যায়, যে কেউ রিপ্লাই দিতে পারে; ১৫ সেকেন্ডে নিজে রিফ্রেশ হয় */
export default function CommentsPanel({ postId, me, onTotal, focus }: { postId: number; me: User | null; onTotal: (n: number) => void; focus?: boolean }) {
  const router = useRouter();
  const [list, setList] = useState<NewsComment[] | null>(null);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<{ root: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const totalRef = useRef(onTotal);
  useEffect(() => { totalRef.current = onTotal; }); // প্যারেন্ট প্রতিবার নতুন ফাংশন দিলেও রিফ্রেশ-লুপ হয় না

  const load = useCallback(async () => {
    try {
      const r = await api<{ comments: NewsComment[]; total: number }>(`/news/${postId}/comments`, { silent: true });
      setList(r.comments); totalRef.current(r.total);
    } catch { setList((l) => l ?? []); }
  }, [postId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible" && !busy) load(); }, 15000);
    return () => clearInterval(t);
  }, [load, busy]);
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);

  const startReply = (root: number, name: string, mention: boolean) => {
    setReply({ root, name });
    if (mention) setText((t) => (t.startsWith(`@${name} `) ? t : `@${name} ${t}`));
    setTimeout(() => input.current?.focus(), 30);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!me) { toast.info("কমেন্ট করতে লগইন করুন"); router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`); return; }
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      const r = await post<{ comment: NewsComment; total: number }>(`/news/${postId}/comments`, { body, parent_id: reply?.root }, { silent: true });
      setList((l) => {
        const cur = l ?? [];
        if (!reply) return [...cur, r.comment];
        return cur.map((c) => (c.id === reply.root ? { ...c, replies: [...c.replies, r.comment] } : c));
      });
      onTotal(r.total); setText(""); setReply(null);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  const remove = async (c: NewsComment) => {
    if (!confirm("এই কমেন্ট মুছে ফেলবেন? মুছলে এটি আর দেখা যাবে না।")) return;
    try { await del(`/news/comments/${c.id}`); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  const row = (c: NewsComment, root: number, small = false) => (
    <div key={c.id} className="mn-c">
      <Link href={`/mynews/u/${c.author.id}`} aria-label={c.author.name}><Avatar src={c.author.avatar} name={c.author.name} size={small ? 28 : 34} /></Link>
      <div className="min-w-0 flex-1">
        <div className="mn-bubble inline-block">
          <Link href={`/mynews/u/${c.author.id}`} className="inline-flex items-center gap-1 text-[13px] font-extrabold">{c.author.name}{c.author.verified && <VerifiedBadge />}</Link>
          <p>{c.body}</p>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-3 pl-2">
          <span className="mn-time">{timeAgo(c.created_at)}</span>
          <button type="button" className="mn-link" onClick={() => startReply(root, c.author.name, small)}>↩ রিপ্লাই</button>
          {c.can_delete && <button type="button" className="mn-link !text-[var(--red)]" onClick={() => remove(c)}>মুছুন</button>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mn-cm" aria-label="কমেন্ট">
      {list === null && <p className="muted text-sm">কমেন্ট লোড হচ্ছে…</p>}
      {list !== null && list.length === 0 && <p className="muted text-center text-sm">এখনো কেউ কমেন্ট করেনি — প্রথম কমেন্টটি আপনার হোক 💬</p>}
      {list?.map((c) => (
        <div key={c.id} className="grid gap-2">
          {row(c, c.id)}
          {c.replies.length > 0 && <div className="mn-replies">{c.replies.map((r) => row(r, c.id, true))}</div>}
        </div>
      ))}

      <form onSubmit={submit} className="grid gap-1.5">
        {reply && (
          <p className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1 text-xs">
            <span>↩ <b>{reply.name}</b>-কে রিপ্লাই দিচ্ছেন</span>
            <button type="button" className="mn-link" onClick={() => { setReply(null); setText((t) => t.replace(`@${reply.name} `, "")); }}>✕ বাতিল</button>
          </p>
        )}
        <div className="flex items-center gap-2">
          {me && <Avatar src={me.avatar} name={me.name} size={32} />}
          <input ref={input} className="mn-in" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder={me ? (reply ? "রিপ্লাই লিখুন…" : "কমেন্ট লিখুন…") : "কমেন্ট করতে লগইন করুন"} aria-label="কমেন্ট লিখুন" />
          <button className="mn-btn mn-btn-gold mn-btn-sm mn-round" disabled={busy || !text.trim()} aria-label="পাঠান">{busy ? "…" : "➤"}</button>
        </div>
        {err && <p role="alert" className="text-xs text-[var(--red)]">⚠️ {err}</p>}
      </form>
    </div>
  );
}
