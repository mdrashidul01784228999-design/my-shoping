"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar, { Stars, VerifiedBadge } from "./Avatar";
import { useAuth } from "./Providers";
import { api, del, post } from "@/lib/client";
import { fdate } from "@/lib/format";
import { toast } from "@/lib/toast";

type C = { id: number; body: string; rating: number | null; created_at: string; mine: boolean; buyer: boolean; user: { id?: string; name: string; avatar?: string | null; verified?: boolean } };
type Res = { comments: C[]; meta: { page: number; last_page: number; total: number }; rating: { count: number; avg: number | null } };

/** পণ্যের কমেন্ট ও রেটিং: সবাই দেখতে পারে, লগইন করা ইউজার লিখতে পারে */
export default function Comments({ slug }: { slug: string }) {
  const { user } = useAuth();
  const [list, setList] = useState<C[] | null>(null);
  const [meta, setMeta] = useState<Res["meta"] | null>(null);
  const [rating, setRating] = useState<Res["rating"] | null>(null);
  const [body, setBody] = useState("");
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async (page = 1, append = false) => {
    try {
      const r = await api<Res>(`/products/${encodeURIComponent(slug)}/comments?page=${page}`, { silent: true });
      setList((o) => (append ? [...(o ?? []), ...r.comments] : r.comments)); setMeta(r.meta); setRating(r.rating);
    } catch { setList((o) => o ?? []); }
  }, [slug]);
  useEffect(() => { load(); }, [load, user?.id]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await post(`/products/${encodeURIComponent(slug)}/comments`, { body: body.trim(), rating: stars || undefined }, { silent: true }); setBody(""); setStars(0); toast.success("কমেন্ট যোগ হয়েছে"); await load(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const remove = async (id: number) => { if (!confirm("কমেন্টটি মুছবেন?")) return; try { await del(`/comments/${id}`); setList((o) => (o ?? []).filter((c) => c.id !== id)); } catch { /* টোস্টে দেখানো হয়েছে */ } };

  return (
    <section className="mt-10" aria-label="কমেন্ট ও রেটিং">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-xl font-bold">💬 কমেন্ট ও <span className="gold-text">রেটিং</span></h2>
        {!!rating?.count && <span className="flex items-center gap-1.5 text-sm"><Stars value={rating.avg ?? 0} size={15} /><b>{rating.avg}</b><span className="muted">({rating.count.toLocaleString("bn-BD")}টি রেটিং)</span></span>}
      </div>

      {user ? (
        <form onSubmit={send} className="card mt-4 p-3 sm:p-4">
          <div className="mb-2 flex items-center gap-1" role="radiogroup" aria-label="রেটিং (ঐচ্ছিক)">
            <span className="muted mr-1 text-xs">রেটিং:</span>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} onClick={() => setStars(stars === n ? 0 : n)} className={`text-2xl leading-none ${n <= stars ? "text-[var(--gold)]" : "text-white/25"}`} aria-label={`${n} স্টার`}>★</button>)}
          </div>
          <textarea className="input" rows={3} maxLength={1000} required minLength={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="পণ্য সম্পর্কে আপনার মতামত লিখুন…" />
          {err && <p className="mt-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
          <button className="btn btn-gold btn-sm mt-3 w-full sm:w-auto" disabled={busy}>{busy ? "পাঠানো হচ্ছে…" : "কমেন্ট করুন"}</button>
        </form>
      ) : (
        <p className="card mt-4 p-4 text-sm">কমেন্ট বা রেটিং দিতে <Link className="font-bold text-[var(--gold)] underline" href={`/login?next=/products/${slug}`}>লগইন করুন</Link>।</p>
      )}

      <div className="mt-4 space-y-3">
        {list === null ? <p className="muted text-sm">লোড হচ্ছে…</p>
          : !list.length ? <p className="muted text-sm">এখনও কোনো কমেন্ট নেই — প্রথম কমেন্ট আপনিই করুন!</p>
          : list.map((c) => (
            <article key={c.id} className="card flex gap-3 p-3 sm:p-4">
              <Avatar src={c.user.avatar} name={c.user.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm"><b className="truncate">{c.user.name}</b>{c.user.verified && <VerifiedBadge />}{c.buyer && <span className="badge b-green">✓ ক্রেতা</span>}<span className="muted text-xs">{fdate(c.created_at)}</span></p>
                {c.rating ? <Stars value={c.rating} size={14} /> : null}
                <p className="mt-1 whitespace-pre-line text-sm leading-6">{c.body}</p>
                {c.mine && <button type="button" onClick={() => remove(c.id)} className="muted mt-1 text-xs underline">মুছুন</button>}
              </div>
            </article>
          ))}
        {meta && meta.page < meta.last_page && <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => load(meta.page + 1, true)}>আরও কমেন্ট দেখুন</button>}
      </div>
    </section>
  );
}
