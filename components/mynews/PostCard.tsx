"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { copyText } from "@/components/ShareBox";
import { api, del, post as postApi, put } from "@/lib/client";
import { buzz, play } from "@/lib/mnSound";
import type { User } from "@/lib/format";
import { toast } from "@/lib/toast";
import Portal from "./Portal";
import { bn, fileUrl, hueOf, REACTIONS, reactionOf, timeAgo, topReactions, type NewsAuthor, type NewsPost, type NewsShared, type ReactionKey } from "@/lib/mynews";
import CommentsPanel from "./CommentsPanel";
import SubscribeButton from "./SubscribeButton";

const seen = new Set<number>(); // এই ট্যাবে যেগুলোর ভিউ পাঠানো হয়ে গেছে
const CLAMP = 320;

function Linkified({ text }: { text: string }) {
  return <>{text.split(/(https?:\/\/[^\s]+)/g).map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow ugc">{p}</a> : <span key={i}>{p}</span>))}</>;
}

type AuthorPatch = (id: string, p: { subscribed: boolean; subscribers: number }) => void;

function Who({ a, sub, me, onAuthor }: { a: NewsAuthor; sub?: string; me?: User | null; onAuthor?: AuthorPatch }) {
  return (
    <div className="mn-head">
      <Link href={`/mynews/u/${a.id}`} aria-label={`${a.name} এর প্রোফাইল`} className="mn-av3d"><Avatar src={a.avatar} name={a.name} size={46} /></Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/mynews/u/${a.id}`} className="mn-name">{a.name}{a.verified && <VerifiedBadge />}</Link>
          {me !== undefined && a.subscribed !== undefined && <SubscribeButton author={a} me={me} onChange={onAuthor} />}
        </div>
        {sub && <p className="mn-time">{sub}</p>}
      </div>
    </div>
  );
}

function Gallery({ images, onOpen }: { images: string[]; onOpen: (i: number) => void }) {
  if (!images.length) return null;
  const n = Math.min(images.length, 4);
  return (
    <div className={`mn-imgs n${n}`}>
      {images.slice(0, 4).map((u, i) => (
        <button type="button" key={u + i} onClick={() => onOpen(i)} aria-label={`ছবি ${i + 1} বড় করে দেখুন`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl(u)} alt={`পোস্টের ছবি ${i + 1}`} loading="lazy" decoding="async" onError={(e) => { (e.currentTarget.parentElement as HTMLElement | null)?.classList.add("mn-broken"); e.currentTarget.style.visibility = "hidden"; }} />
        </button>
      ))}
    </div>
  );
}

type Props = { post: NewsPost; me: User | null; onPatch: (id: number, patch: Partial<NewsPost>) => void; onDelete: (id: number) => void; onShared?: (p: NewsPost) => void; onAuthor?: AuthorPatch; startOpen?: boolean };

/** ৩D পোস্ট কার্ড: মাউসে হেলে, রিঅ্যাকশন (লং-প্রেস/হোভারে ৬টি), সাবস্ক্রাইব, কমেন্ট, শেয়ার, ভিউ-সংখ্যা, শেয়ার করা পোস্ট */
function PostCard({ post, me, onPatch, onDelete, onShared, onAuthor, startOpen = false }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(startOpen);
  const [more, setMore] = useState(false);
  const [menu, setMenu] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [box, setBox] = useState<{ list: string[]; i: number } | null>(null);
  const [viewers, setViewers] = useState<{ total: number; guests: number; users: (NewsAuthor & { at: string })[] } | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [tray, setTray] = useState(false);
  const trayT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPress = useRef(false);
  const hue = hueOf(post.author.id || String(post.id));

  useEffect(() => { setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"); }, []);
  useEffect(() => () => { if (trayT.current) clearTimeout(trayT.current); }, []);

  // কার্ডের অর্ধেকের বেশি ১.২ সেকেন্ড স্ক্রিনে থাকলে একটি ভিউ গোনা হয় (মালিক পয়েন্ট পান)
  useEffect(() => {
    const el = ref.current;
    if (!el || seen.has(post.id)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        timer = setTimeout(() => {
          if (seen.has(post.id)) return;
          seen.add(post.id);
          postApi<{ views: number }>(`/news/${post.id}/view`, undefined, { silent: true })
            .then((r) => onPatch(post.id, { views: r.views }))
            .catch(() => seen.delete(post.id));
          io.disconnect();
        }, 1200);
      } else if (timer) clearTimeout(timer);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  // রিঅ্যাকশন ট্রে: বাইরে ট্যাপ করলে বন্ধ
  useEffect(() => {
    if (!tray) return;
    const f = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.(`[data-rx="${post.id}"]`)) setTray(false); };
    document.addEventListener("pointerdown", f);
    return () => document.removeEventListener("pointerdown", f);
  }, [tray, post.id]);

  // পোস্টের মেনু: বাইরে ট্যাপ করলে বন্ধ (কার্ডে backdrop-filter থাকায় fixed ব্যাকড্রপ কাজ করত না)
  useEffect(() => {
    if (!menu) return;
    const f = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.(`[data-pm="${post.id}"]`)) setMenu(false); };
    document.addEventListener("pointerdown", f);
    return () => document.removeEventListener("pointerdown", f);
  }, [menu, post.id]);

  // ছবির লাইটবক্স: Esc দিয়ে বন্ধ, ← → দিয়ে ছবি বদল
  useEffect(() => {
    if (!box) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBox(null);
      else if (e.key === "ArrowRight") setBox((b) => b && { ...b, i: (b.i + 1) % b.list.length });
      else if (e.key === "ArrowLeft") setBox((b) => b && { ...b, i: (b.i + b.list.length - 1) % b.list.length });
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [box]);

  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || open) return;
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateX(${((0.5 - y) * 5).toFixed(2)}deg) rotateY(${((x - 0.5) * 7).toFixed(2)}deg) translateY(-3px)`;
    el.style.setProperty("--gx", `${(x * 100).toFixed(0)}%`); el.style.setProperty("--gy", `${(y * 100).toFixed(0)}%`);
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };

  const needLogin = (what: string) => { toast.info(`${what} লগইন করুন`); router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); };

  const later = (fn: () => void, ms: number) => { if (trayT.current) clearTimeout(trayT.current); trayT.current = setTimeout(fn, ms); };
  const clr = () => { if (trayT.current) { clearTimeout(trayT.current); trayT.current = null; } };

  /** রিঅ্যাকশন দেওয়া/বদলানো/সরানো — সঙ্গে সঙ্গে দেখায়, তারপর সার্ভারের সংখ্যা বসে */
  const react = async (k: ReactionKey) => {
    if (!me) return needLogin("রিঅ্যাক্ট দিতে");
    const prev = post.my_reaction, next = prev === k ? null : k;
    play("pop"); buzz(10);
    const rx = { ...post.reactions };
    if (prev) rx[prev] = Math.max(0, (rx[prev] ?? 0) - 1);
    if (next) rx[next] = (rx[next] ?? 0) + 1;
    onPatch(post.id, { my_reaction: next, liked: !!next, likes: Math.max(0, post.likes + (prev ? -1 : 0) + (next ? 1 : 0)), reactions: rx });
    try {
      const r = await postApi<{ my_reaction: ReactionKey | null; liked: boolean; likes: number; reactions: NewsPost["reactions"] }>(`/news/${post.id}/react`, { type: k }, { silent: true });
      onPatch(post.id, { my_reaction: r.my_reaction, liked: r.liked, likes: r.likes, reactions: r.reactions });
    } catch { onPatch(post.id, { my_reaction: prev, liked: !!prev, likes: post.likes, reactions: post.reactions }); toast.error("রিঅ্যাক্ট দেওয়া যায়নি — আবার চেষ্টা করুন"); }
  };

  const postUrl = () => `${window.location.origin}/mynews/${post.id}`;
  const countLink = (): void => { if (me) postApi<{ shares: number }>(`/news/${post.id}/shared-link`, undefined, { silent: true }).then((r) => onPatch(post.id, { shares: r.shares })).catch(() => {}); };
  const copy = async () => { if (await copyText(postUrl())) { toast.success("লিংক কপি হয়েছে"); countLink(); } else toast.error("কপি হয়নি — লিংকটি নিজে কপি করুন"); };
  const nativeShare = () => { navigator.share({ title: post.author.name + " এর পোস্ট", text: (post.body ?? "").slice(0, 100), url: postUrl() }).then(countLink).catch(() => {}); };
  const shareNow = async () => {
    if (!me) return needLogin("শেয়ার করতে");
    setBusy(true);
    try {
      const r = await postApi<{ post: NewsPost; shares: number }>(`/news/${post.id}/share`, { body: caption.trim() || undefined }, { silent: true });
      onPatch(post.id, { shares: r.shares }); onShared?.(r.post);
      setShareOpen(false); setCaption(""); toast.success("আপনার টাইমলাইনে শেয়ার হয়েছে ✅");
    } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!confirm("এই পোস্ট মুছে ফেলবেন? মুছলে এটি আর কারো কাছে দেখা যাবে না।")) return;
    try { await del(`/news/${post.id}`); onDelete(post.id); toast.success("পোস্ট মুছে গেছে"); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };
  const saveEdit = async () => {
    if (edit === null) return;
    try { onPatch(post.id, await put<NewsPost>(`/news/${post.id}`, { body: edit })); setEdit(null); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };
  const showViewers = async () => {
    try { setViewers(await api(`/news/${post.id}/viewers`, { silent: true })); } catch (x) { toast.error((x as Error).message); }
  };

  const body = post.body ?? "";
  const clipped = !more && body.length > CLAMP;
  const sh: NewsShared | null = post.shared;
  const cm = post.commenters;
  const mine = reactionOf(post.my_reaction);
  const tops = topReactions(post.reactions ?? {});

  return (
    <article ref={ref} onPointerMove={move} onPointerLeave={leave} className="mn-card" style={{ "--h": hue } as React.CSSProperties} aria-label={`${post.author.name} এর পোস্ট`}>
      <div className="flex items-start justify-between gap-2">
        <div className="mn-pop min-w-0 flex-1"><Who a={post.author} me={me} onAuthor={onAuthor} sub={timeAgo(post.created_at) + (post.shared ? " · শেয়ার করেছেন" : "")} /></div>
        <div className="relative" data-pm={post.id}>
          <button type="button" className="mn-x" aria-haspopup="menu" aria-expanded={menu} aria-label="পোস্টের মেনু" onClick={() => setMenu((m) => !m)}>⋯</button>
          {menu && (
            <>
              <div role="menu" className="mn-pop-menu">
                {post.mine && <button role="menuitem" onClick={() => { setEdit(post.body ?? ""); setMenu(false); }}>✏️ এডিট করুন</button>}
                {post.mine && <button role="menuitem" onClick={() => { setMenu(false); showViewers(); }}>👁️ কারা দেখেছে</button>}
                {me && !post.mine && post.author.subscribed && <button role="menuitem" onClick={() => { setMenu(false); router.push(`/mynews/chat/${post.author.id}`); }}>💬 মেসেজ করুন</button>}
                <button role="menuitem" onClick={() => { setMenu(false); copy(); }}>🔗 লিংক কপি</button>
                {post.can_delete && <button role="menuitem" className="danger" onClick={() => { setMenu(false); remove(); }}>🗑️ মুছুন</button>}
              </div>
            </>
          )}
        </div>
      </div>

      {edit !== null ? (
        <div className="mt-3 grid gap-2">
          <textarea className="mn-ta" rows={4} maxLength={3000} value={edit} onChange={(e) => setEdit(e.target.value)} aria-label="পোস্ট এডিট" />
          <div className="flex gap-2"><button className="mn-btn mn-btn-gold mn-btn-sm" onClick={saveEdit}>💾 সেভ</button><button className="mn-btn mn-btn-sm" onClick={() => setEdit(null)}>বাতিল</button></div>
        </div>
      ) : body && (
        <div className="mn-body mn-pop-sm">
          <Linkified text={clipped ? body.slice(0, CLAMP) + "…" : body} />
          {body.length > CLAMP && <button type="button" className="mn-more block" onClick={() => setMore((m) => !m)}>{more ? "কম দেখুন" : "আরও দেখুন"}</button>}
        </div>
      )}

      <Gallery images={post.images} onOpen={(i) => setBox({ list: post.images, i })} />

      {sh && (
        <div className="mn-shared">
          {"deleted" in sh ? <p className="muted text-sm">এই পোস্টটি আর নেই (মুছে ফেলা হয়েছে)</p> : (
            <>
              <Who a={sh.author} sub={timeAgo(sh.created_at)} />
              {sh.body && <p className="mn-body !mt-2 text-[.95rem]"><Linkified text={sh.body.length > 220 ? sh.body.slice(0, 220) + "…" : sh.body} /></p>}
              <Gallery images={sh.images} onOpen={(i) => setBox({ list: sh.images, i })} />
              <Link href={`/mynews/${sh.id}`} className="mn-more mt-1 inline-block">মূল পোস্ট দেখুন →</Link>
            </>
          )}
        </div>
      )}

      <div className="mn-stats">
        {me && post.mine
          ? <button type="button" onClick={showViewers} aria-label="কারা দেখেছে দেখুন">👁️ <b>{bn(post.views)}</b></button>
          : <span title="ভিউ">👁️ <b>{bn(post.views)}</b></span>}
        <span className="mn-rxsum" title="রিঅ্যাকশন">
          {tops.length > 0 ? <span className="mn-rxe">{tops.map((r) => <i key={r.k}>{r.e}</i>)}</span> : <span>👍</span>}
          <b>{bn(post.likes)}</b>
        </span>
        <button type="button" onClick={() => setOpen(true)}>💬 <b>{bn(post.comments)}</b></button>
        <span title="শেয়ার">🔁 <b>{bn(post.shares)}</b></span>
        {cm.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="ml-auto inline-flex items-center gap-1.5" aria-label="কারা কমেন্ট করেছে">
            <span className="flex -space-x-2">{cm.map((c) => <span key={c.id} title={c.name}><Avatar src={c.avatar} name={c.name} size={20} /></span>)}</span>
            <span className="hidden text-[11px] sm:inline">{cm[0].name}{cm.length > 1 ? ` ও আরও ${bn(cm.length - 1)} জন` : ""}</span>
          </button>
        )}
      </div>

      <div className="mn-actions">
        <div className="mn-rxwrap" data-rx={post.id}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") later(() => setTray(true), 350); }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") later(() => setTray(false), 250); }}>
          {tray && (
            <div className="mn-tray" role="menu" aria-label="রিঅ্যাকশন বেছে নিন">
              {REACTIONS.map((r, i) => (
                <button key={r.k} type="button" role="menuitem" className={post.my_reaction === r.k ? "on" : ""} style={{ animationDelay: `${i * 35}ms` }} title={r.l} aria-label={r.l} onClick={() => { setTray(false); react(r.k); }}>{r.e}</button>
              ))}
            </div>
          )}
          <button type="button" className={`mn-act like ${mine ? "on" : ""}`} aria-pressed={!!mine}
            onPointerDown={(e) => { longPress.current = false; if (e.pointerType !== "mouse") later(() => { longPress.current = true; setTray(true); }, 420); }}
            onPointerUp={(e) => { if (e.pointerType !== "mouse") clr(); }}
            onPointerCancel={clr}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => { if (longPress.current) { longPress.current = false; return; } setTray(false); react(post.my_reaction ?? "like"); }}>
            <span className="heart">{mine ? mine.e : "🤍"}</span> {mine ? mine.l : "লাইক"}
          </button>
        </div>
        <button type="button" className={`mn-act ${open ? "on" : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>💬 কমেন্ট</button>
        <button type="button" className={`mn-act ${shareOpen ? "on" : ""}`} aria-expanded={shareOpen} onClick={() => setShareOpen((o) => !o)}>🔁 শেয়ার</button>
      </div>

      {shareOpen && (
        <div className="mn-cm">
          <textarea className="mn-ta" rows={2} maxLength={3000} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="কিছু লিখে শেয়ার করুন (ঐচ্ছিক)…" aria-label="শেয়ারের লেখা" />
          <p className="muted text-xs">⚠️ টাইমলাইনে শেয়ার করলে সেটিও আজকের পোস্ট-সীমায় গোনা হয়।</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="mn-btn mn-btn-gold mn-btn-sm" disabled={busy} onClick={shareNow}>{busy ? "শেয়ার হচ্ছে…" : "📤 আমার টাইমলাইনে শেয়ার"}</button>
            <button type="button" className="mn-btn mn-btn-sm" onClick={copy}>🔗 লিংক কপি</button>
            {canShare && <button type="button" className="mn-btn mn-btn-sm" onClick={nativeShare}>📲 অন্য অ্যাপে</button>}
          </div>
        </div>
      )}

      {open && <CommentsPanel postId={post.id} me={me} focus={!startOpen} onTotal={(n) => onPatch(post.id, { comments: n })} />}

      {box && (
        <Portal>
        <div className="mn-modal mn-modal-dark" role="dialog" aria-modal="true" aria-label="ছবি" onClick={() => setBox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl(box.list[box.i])} alt={`ছবি ${box.i + 1}`} className="max-h-[88dvh] max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          {box.list.length > 1 && (
            <div className="absolute bottom-6 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button className="mn-btn mn-btn-sm" onClick={() => setBox((b) => b && { ...b, i: (b.i + b.list.length - 1) % b.list.length })}>◀</button>
              <span className="mn-chip">{bn(box.i + 1)}/{bn(box.list.length)}</span>
              <button className="mn-btn mn-btn-sm" onClick={() => setBox((b) => b && { ...b, i: (b.i + 1) % b.list.length })}>▶</button>
            </div>
          )}
        </div>
        </Portal>
      )}

      {viewers && (
        <Portal>
        <div className="mn-modal" role="dialog" aria-modal="true" aria-label="কারা দেখেছে" onClick={() => setViewers(null)}>
          <div className="mn-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mn-grab" aria-hidden />
            <div className="mb-3 flex items-center justify-between"><h3 className="font-extrabold">👁️ কারা দেখেছে ({bn(viewers.total)})</h3><button className="mn-x" onClick={() => setViewers(null)} aria-label="বন্ধ">✕</button></div>
            {viewers.users.length === 0 && <p className="muted text-sm">এখনো কোনো লগইন করা ইউজার দেখেনি।</p>}
            <ul className="grid gap-2">
              {viewers.users.map((u) => (
                <li key={u.id}><Link href={`/mynews/u/${u.id}`} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-white/5"><Avatar src={u.avatar} name={u.name} size={36} /><span className="min-w-0 flex-1 truncate font-semibold">{u.name}{u.verified && <> <VerifiedBadge /></>}</span><span className="mn-time">{timeAgo(u.at)}</span></Link></li>
              ))}
            </ul>
            {viewers.guests > 0 && <p className="muted mt-3 text-xs">+ {bn(viewers.guests)} জন অতিথি (লগইন ছাড়া)</p>}
          </div>
        </div>
        </Portal>
      )}
    </article>
  );
}

export default memo(PostCard);
