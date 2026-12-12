"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api } from "@/lib/client";
import { gtk } from "@/lib/game";
import { buzz, play } from "@/lib/mnSound";
import { bn, type MnView, type NewsAuthor, type NewsLive, type NewsPost } from "@/lib/mynews";
import Composer from "./Composer";
import EarnBox from "./EarnBox";
import PostCard from "./PostCard";
import ProfileHead from "./ProfileHead";
import { useEarn } from "./useEarn";

type Page = { posts: NewsPost[]; next: number | null };
const PER_PAGE = 10; // একবারে ১০টি পোস্ট; নিচে স্ক্রল করলে পরের ১০টি নিজে লোড হয়

/**
 * মাইনিউজ ফিড (রিয়েলটাইম): ১০টি করে পোস্ট, স্ক্রলে অটো লোড, নতুন পোস্টের নোটিশ, সংখ্যা (রিঅ্যাকশন/কমেন্ট/ভিউ/শেয়ার) ৬ সেকেন্ডে নিজে আপডেট।
 * ভিউ: ?v=all (হোম) · subs (সাবস্ক্রাইব করাদের) · mine (আমার পোস্ট) · earn (আয়)। forUser দিলে একজনের প্রোফাইল।
 */
export default function Feed({ forUser }: { forUser?: string }) {
  const { user, loading: authLoading } = useAuth();
  const me = user ?? null;
  const uid = me?.id ?? "";
  const sp = useSearchParams();
  const raw = sp.get("v");
  const view: MnView | "user" = forUser ? "user" : raw === "subs" || raw === "mine" || raw === "earn" ? raw : "all";
  const { earn, reload: reloadEarn } = useEarn(!!me);

  const [term, setTerm] = useState("");
  const [q, setQ] = useState("");
  const [searchOn, setSearchOn] = useState(false);
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fresh, setFresh] = useState(0);
  const [compose, setCompose] = useState(false);
  const [subs, setSubs] = useState<NewsAuthor[] | null>(null);
  const [synced, setSynced] = useState<{ id: string; subscribed: boolean; subscribers: number } | null>(null);
  const top = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const postsRef = useRef<NewsPost[]>([]);
  const gen = useRef(0); // ট্যাব/সার্চ বদলালে আগের ধীর রেসপন্স ফেলে দিতে
  postsRef.current = posts;

  // সার্চ বক্স: টাইপ থামলে ০.৪ সেকেন্ড পর খোঁজে
  useEffect(() => { const t = setTimeout(() => setQ(term.trim()), 400); return () => clearTimeout(t); }, [term]);

  // নিচের "+" বাটন / ?compose=1 থেকে নতুন পোস্টের শীট খোলে
  useEffect(() => {
    const open = () => setCompose(true);
    window.addEventListener("mn:compose", open);
    if (!forUser && sp.get("compose") === "1") { setCompose(true); window.history.replaceState(null, "", "/mynews"); }
    return () => window.removeEventListener("mn:compose", open);
  }, [sp, forUser]);

  const blocked = view === "earn" || (view === "mine" && !uid) || (view === "subs" && !me);
  const base = useMemo(() => {
    const p = new URLSearchParams({ limit: String(PER_PAGE) });
    if (view === "subs") p.set("feed", "subs");
    if (view === "mine" && uid) p.set("user", uid);
    if (view === "user" && forUser) p.set("user", forUser);
    if (q && view === "all") p.set("q", q);
    return p.toString();
  }, [view, uid, forUser, q]);

  const reload = useCallback(async () => {
    if (blocked) { setPosts([]); setNext(null); setLoading(false); return; }
    const my = ++gen.current;
    setLoading(true); setErr(""); setFresh(0);
    try {
      const r = await api<Page>(`/news?${base}`, { silent: true });
      if (my !== gen.current) return;
      setPosts(r.posts); setNext(r.next); top.current = r.posts[0]?.id ?? 0;
    } catch (e) { if (my === gen.current) setErr((e as Error).message); } finally { if (my === gen.current) setLoading(false); }
  }, [base, blocked]);

  useEffect(() => { reload(); }, [reload]);

  const loadMore = useCallback(async () => {
    if (!next || moreBusy) return;
    setMoreBusy(true);
    const my = gen.current;
    try {
      const r = await api<Page>(`/news?${base}&cursor=${next}`, { silent: true });
      if (my !== gen.current) return;
      setPosts((p) => [...p, ...r.posts.filter((x) => !p.some((y) => y.id === x.id))]); setNext(r.next);
    } catch { /* আবার চেষ্টা বাটন আছে */ } finally { setMoreBusy(false); }
  }, [next, moreBusy, base]);

  // নিচে পৌঁছালে নিজে পরের ১০টি পোস্ট আনে
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) loadMore(); }, { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [next, loadMore]);

  // রিয়েলটাইম: প্রতি ৬ সেকেন্ডে দেখানো পোস্টের সংখ্যা, মুছে/লুকানো পোস্ট ও নতুন পোস্টের সংখ্যা
  useEffect(() => {
    if (blocked) return;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const ids = postsRef.current.slice(0, 200).map((p) => p.id).join(",");
      const trackNew = (view === "all" || view === "subs") && top.current > 0;
      try {
        const r = await api<NewsLive>(`/news/live?ids=${ids}${trackNew ? `&after=${top.current}` : ""}${view === "subs" ? "&feed=subs" : ""}`, { silent: true });
        const gone = new Set(r.gone);
        setPosts((l) => {
          let changed = false;
          const out: NewsPost[] = [];
          for (const p of l) {
            if (gone.has(p.id)) { changed = true; continue; }
            const s = r.stats[String(p.id)];
            if (s && (s.likes !== p.likes || s.comments !== p.comments || s.shares !== p.shares || s.views !== p.views || JSON.stringify(s.reactions) !== JSON.stringify(p.reactions ?? {}))) {
              changed = true; out.push({ ...p, likes: s.likes, comments: s.comments, shares: s.shares, views: s.views, reactions: s.reactions }); continue;
            }
            out.push(p);
          }
          return changed ? out : l;
        });
        const nf = trackNew ? r.new : 0;
        setFresh((old) => { if (nf > old) play("notify"); return nf; });
      } catch { /* ignore */ }
    };
    const t = setInterval(tick, 6000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [blocked, view]);

  // সাবস্ক্রাইব ট্যাবে: আমি যাদের সাবস্ক্রাইব করেছি তাদের ছবির সারি
  useEffect(() => {
    if (view !== "subs" || !me) return;
    let off = false;
    api<{ authors: NewsAuthor[] }>("/my/news/subscriptions", { silent: true }).then((r) => { if (!off) setSubs(r.authors); }).catch(() => { if (!off) setSubs([]); });
    return () => { off = true; };
  }, [view, me, synced]);

  const patch = useCallback((id: number, p: Partial<NewsPost>) => setPosts((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x))), []);
  const remove = useCallback((id: number) => { setPosts((l) => l.filter((x) => x.id !== id)); reloadEarn(); }, [reloadEarn]);
  const add = useCallback((p: NewsPost) => { play("send"); buzz(15); setPosts((l) => [p, ...l.filter((x) => x.id !== p.id)]); top.current = Math.max(top.current, p.id); reloadEarn(); }, [reloadEarn]);
  /** একজন লেখকের সাবস্ক্রাইব অবস্থা বদলালে ফিডের তার সব পোস্টেও বদলে দেয় */
  const patchAuthor = useCallback((id: string, p: { subscribed: boolean; subscribers: number }) => {
    setPosts((l) => l.map((x) => (x.author.id === id ? { ...x, author: { ...x.author, ...p } } : x)));
    setSynced({ id, ...p });
  }, []);

  const showFresh = () => { reload(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const loginHere = <Link href={`/login?next=${encodeURIComponent(forUser ? `/mynews/u/${forUser}` : "/mynews")}`} className="mn-btn mn-btn-gold mn-btn-sm">লগইন করুন</Link>;
  const left = earn ? Math.max(0, earn.limits.max_posts - earn.limits.posts_today) : null;

  return (
    <div className="mn-feed">
      {view === "user" && forUser && <ProfileHead id={forUser} me={me} sync={synced} />}

      {view !== "user" && view !== "earn" && (
        <>
          <button type="button" className="mn-teaser" onClick={() => setCompose(true)}>
            {me ? <Avatar src={me.avatar} name={me.name} size={40} /> : <span className="mn-teaser-ic">✍️</span>}
            <span className="mn-teaser-t">{me ? `${me.name}, আপনার মনে কী আছে?` : "লগইন করে পোস্ট করুন — ছবি, লেখা, যা খুশি!"}</span>
            <b>{left !== null ? (left > 0 ? `${bn(left)}টি বাকি` : "আজ শেষ") : "📝"}</b>
          </button>

          {me && earn?.chat && !earn.chat.today.active && !earn.chat.month.failed && (
            <Link href="/mynews/chat" className="mn-remind" aria-label="আজকের মেসেঞ্জার কথা বাকি">
              <span>💬 আজ এখনো কথা বলেননি — রোজ কথা বললে মাস শেষে টাকা!</span><b>{bn(earn.chat.today.points)}/{bn(earn.chat.today.min_active)} →</b>
            </Link>
          )}
          {me && earn && (
            <Link href="/mynews?v=earn" className="mn-strip" aria-label="আমার আয় দেখুন">
              <span>💰 আজ <b>{bn(earn.today.points)}</b> পয়েন্ট</span>
              <span>≈ <b>{gtk(earn.today.estimate)}</b></span>
              <span>👁️ <b>{bn(earn.stats.views)}</b></span>
              <span>🔔 <b>{bn(earn.stats.subscribers ?? 0)}</b></span>
            </Link>
          )}

          {view === "all" && (
            <div className="mn-search">
              {searchOn ? (
                <>
                  <input className="mn-in" autoFocus value={term} onChange={(e) => setTerm(e.target.value)} placeholder="পোস্টের লেখা খুঁজুন…" aria-label="পোস্ট খুঁজুন" maxLength={60} />
                  <button type="button" className="mn-x" onClick={() => { setSearchOn(false); setTerm(""); }} aria-label="সার্চ বন্ধ">✕</button>
                </>
              ) : (
                <button type="button" className="mn-btn mn-btn-sm" onClick={() => setSearchOn(true)}>🔍 খুঁজুন</button>
              )}
            </div>
          )}
        </>
      )}

      {view === "subs" && me && (
        <div className="mn-stories" aria-label="আমার সাবস্ক্রিপশন">
          {subs === null && <span className="muted text-xs">লোড হচ্ছে…</span>}
          {subs?.length === 0 && <span className="muted text-xs">এখনো কাউকে সাবস্ক্রাইব করেননি — কোনো পোস্টের 🔔 সাবস্ক্রাইব বাটন চাপুন।</span>}
          {subs?.map((a) => (
            <Link key={a.id} href={`/mynews/u/${a.id}`} className="mn-story"><span className="mn-story-ring"><Avatar src={a.avatar} name={a.name} size={52} /></span><small className="truncate">{a.name}{a.verified ? " ✓" : ""}</small></Link>
          ))}
        </div>
      )}

      {view === "earn" && (me ? <EarnBox d={earn} /> : (authLoading ? <div className="mn-skel" /> : <div className="mn-empty"><span className="text-4xl">💰</span><p className="mt-2 font-bold">আয় দেখতে লগইন করুন</p><div className="mt-3">{loginHere}</div></div>))}

      {fresh > 0 && !blocked && <button className="mn-btn mn-btn-gold mn-pill" onClick={showFresh}>🔔 {bn(fresh)}টি নতুন পোস্ট এসেছে — দেখুন</button>}

      {view !== "earn" && (
        <>
          {blocked && !authLoading && (
            <div className="mn-empty"><span className="text-4xl">{view === "subs" ? "🔔" : "👤"}</span><p className="mt-2 font-bold">{view === "subs" ? "সাবস্ক্রাইব করা অ্যাকাউন্টের পোস্ট দেখতে লগইন করুন" : "নিজের পোস্ট দেখতে লগইন করুন"}</p><div className="mt-3">{loginHere}</div></div>
          )}
          {!blocked && loading && <><div className="mn-skel" /><div className="mn-skel" /></>}
          {!blocked && !loading && err && <p role="alert" className="mn-empty !text-[var(--red)]">⚠️ {err} <button className="mn-btn mn-btn-sm ml-2" onClick={reload}>🔄 আবার চেষ্টা</button></p>}
          {!blocked && !loading && !err && posts.length === 0 && (
            <div className="mn-empty"><span className="text-4xl">📭</span><p className="mt-2">
              {view === "mine" ? "আপনি এখনো কিছু পোস্ট করেননি।" : view === "subs" ? "সাবস্ক্রাইব করা অ্যাকাউন্টগুলোর এখনো কোনো পোস্ট নেই।" : q ? "এই লেখায় কোনো পোস্ট পাওয়া যায়নি।" : view === "user" ? "এই অ্যাকাউন্টের কোনো পোস্ট নেই।" : "এখনো কোনো পোস্ট নেই — প্রথম পোস্টটি আপনিই করুন!"}
            </p></div>
          )}

          {posts.map((p) => (
            <div key={p.id} className="mn-wrap">
              <PostCard post={p} me={me} onPatch={patch} onDelete={remove} onShared={add} onAuthor={patchAuthor} />
            </div>
          ))}

          {next && <div ref={sentinel} className="py-2 text-center"><button className="mn-btn mn-btn-sm" disabled={moreBusy} onClick={loadMore}>{moreBusy ? "লোড হচ্ছে…" : "⬇️ আরও পোস্ট"}</button></div>}
          {!loading && !blocked && !next && posts.length > 0 && <p className="muted py-2 text-center text-xs">— সব পোস্ট দেখা হয়েছে —</p>}
        </>
      )}

      <Composer me={me} earn={earn} open={compose} onClose={() => setCompose(false)} onPosted={add} />
    </div>
  );
}
