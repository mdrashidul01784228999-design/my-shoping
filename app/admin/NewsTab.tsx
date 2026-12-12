"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del, post, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";
import { REACTIONS, timeAgo } from "@/lib/mynews";

type Au = { id: string; name: string; avatar: string | null; verified: boolean; blocked?: boolean };
type Row = { id: number; body: string | null; images: string[]; shared_post_id: number | null; status: "visible" | "hidden"; deleted: boolean; deleted_at: string | null; deleted_by: string | null; created_at: string; likes: number; comments: number; shares: number; views: number; author: Au };
type Cm = { id: number; post_id: number; parent_id: number | null; body: string; created_at: string; deleted: boolean; deleted_at: string | null; deleted_by: string | null; author: Au };
type Stats = {
  posts: { total: number; visible: number; hidden: number; deleted: number; today: number }; views: number; likes: number; shares: number;
  comments: { live: number; deleted: number }; reactions: Record<string, number>; subscriptions: number; writers: number; verify_requests: number;
  points: { today: number; pending_amount: number; paid_amount: number }; top: (Au & { posts: number; views: number })[];
  chat: { messages: number; today: number; chatters_today: number; points_today: number; paid: number; qualified: number; missed: number };
};
type Setting = { value: number; default: number; min: number; max: number };
type SubTab = "stats" | "posts" | "comments" | "chat" | "payouts" | "settings";
type ChatRow = { id: number; body: string; created_at: string; deleted: boolean; pts: number; from: Au; to: Au };
type MonthRow = { id: number; month: string; points: number; active_days: number; required_days: number; qualified: boolean; amount: number; rate: number; settled_at: string | null; user: Au };

const LABELS: Record<string, [string, string]> = {
  max_posts_per_day: ["দিনে সর্বোচ্চ পোস্ট (প্রতি ইউজার)", "শেয়ার করা পোস্টও গোনা হয়; মুছে ফেললেও গোনা থাকে"],
  points_per_view: ["১টি ভিউয়ে পয়েন্ট", "অন্য লগইন করা ইউজার দেখলে লেখক যত পয়েন্ট পায়"],
  daily_max_points: ["দিনে সর্বোচ্চ পয়েন্ট (প্রতি ইউজার)", "এর বেশি পয়েন্ট আর জমা হয় না"],
  max_per_viewer: ["একই দর্শকের থেকে দিনে সর্বোচ্চ পয়েন্ট-ভিউ", "ফেক ভিউ ঠেকাতে"],
  rate_factor: ["পয়েন্টের দামের গুণক (× গেম-রেট)", "যেমন ০.২৫ = গেম-রেটের এক-চতুর্থাংশ টাকা; কম করলে পয়েন্টের দাম কমে"],
  chat_points_per_msg: ["💬 ১টি মেসেজে পয়েন্ট", "মেসেঞ্জারে মেসেজ পাঠালে যত পয়েন্ট"],
  chat_daily_cap: ["💬 দিনে সর্বোচ্চ মেসেঞ্জার পয়েন্ট (প্রতি ইউজার)", "এর বেশি পয়েন্ট জমা হয় না"],
  chat_peer_cap: ["💬 একজনের সাথে কথা বলে দিনে সর্বোচ্চ পয়েন্ট", "ফেক/নিজেদের মধ্যে মেসেজ করে পয়েন্ট বানানো ঠেকাতে"],
  chat_active_min: ["💬 দিন “কথা বলা” ধরা হবে কত পয়েন্টে", "এই পয়েন্ট বা তার বেশি হলে ওই দিন গোনা হয়"],
  chat_point_value: ["💬 ১ মেসেঞ্জার পয়েন্ট = কত টাকা", "যেমন ০.০৫ = ৫ পয়সা; মাস শেষে পুরো মাসের পয়েন্ট × এই দাম"],
  chat_month_min_days: ["💬 মাসে ন্যূনতম কত দিন কথা বলতে হবে", "০ = মাসের প্রতিটি দিন (একটি বাদ গেলে টাকা নেই); যেমন ২৫ = ২৫ দিন কথা বললেই টাকা"],
};

/** অ্যাডমিন: মাইনিউজের সব — পরিসংখ্যান, পোস্ট (মুছে ফেলা সহ), কমেন্ট, সেটিংস। ১০ সেকেন্ডে নিজে রিফ্রেশ (রিয়েলটাইম) */
export default function NewsTab() {
  const [sub, setSub] = useState<SubTab>("stats");
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-extrabold">📰 মাইনিউজ</h1>
        <span className="badge b-green">● রিয়েলটাইম</span>
      </div>
      <p className="muted mt-1 text-sm">মুছে ফেলা পোস্ট/কমেন্ট ডাটাবেসে থাকে (চিরতরে মোছা হয় না) — ইউজার আর দেখে না, এখান থেকে ফেরানো যায়।</p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist">
        {([["stats", "📊 পরিসংখ্যান"], ["posts", "📝 পোস্ট"], ["comments", "💬 কমেন্ট"], ["chat", "✉️ মেসেজ"], ["payouts", "💰 মেসেঞ্জার পেআউট"], ["settings", "⚙️ সেটিংস"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={sub === k} className={`chip ${sub === k ? "chip-on" : ""}`} onClick={() => setSub(k)}>{l}</button>
        ))}
      </div>
      <div className="mt-4">
        {sub === "stats" && <StatsView />}
        {sub === "posts" && <PostsView />}
        {sub === "comments" && <CommentsView />}
        {sub === "chat" && <ChatView />}
        {sub === "payouts" && <PayoutsView />}
        {sub === "settings" && <SettingsView />}
      </div>
    </div>
  );
}

function useLive<T>(path: string, ms = 10000) {
  const [d, setD] = useState<T | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try { setD(await api<T>(path, { silent: true })); setErr(""); } catch (e) { setErr((e as Error).message || "লোড করা যায়নি"); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => {
    setLoading(true); load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, ms);
    return () => clearInterval(t);
  }, [load, ms]);
  return { d, err, loading, reload: load };
}

function StatsView() {
  const { d, err, loading } = useLive<Stats>("/admin/news/stats");
  if (loading && !d) return <p className="muted text-sm">লোড হচ্ছে…</p>;
  if (err && !d) return <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>;
  if (!d) return null;
  const cards: [string, string, number | string][] = [
    ["📝", "মোট পোস্ট", d.posts.total], ["✅", "দৃশ্যমান", d.posts.visible], ["🙈", "লুকানো", d.posts.hidden], ["🗑️", "মুছে ফেলা (ডাটাবেসে আছে)", d.posts.deleted],
    ["🆕", "আজকের পোস্ট", d.posts.today], ["✍️", "লেখক", d.writers], ["👁️", "মোট ভিউ", d.views], ["👍", "মোট রিঅ্যাকশন", d.likes],
    ["💬", "কমেন্ট", d.comments.live], ["🗑️", "মোছা কমেন্ট", d.comments.deleted], ["🔁", "শেয়ার", d.shares], ["🔔", "সাবস্ক্রিপশন", d.subscriptions],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map(([i, l, v]) => (<div key={l} className="card p-4"><p className="muted text-xs">{i} {l}</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{typeof v === "number" ? bn(v) : v}</p></div>))}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="card p-4">
          <h3 className="font-extrabold">💰 পয়েন্ট ও টাকা</h3>
          <p className="mt-2 text-sm">আজ দেওয়া পয়েন্ট: <b>{bn(d.points.today)}</b></p>
          <p className="text-sm">অপেক্ষমাণ (রাত ১২টায় যাবে): <b>৳{bn(d.points.pending_amount)}</b></p>
          <p className="text-sm">এ পর্যন্ত জমা হয়েছে: <b>৳{bn(d.points.paid_amount)}</b></p>
        </div>
        <div className="card p-4">
          <h3 className="font-extrabold">😍 রিঅ্যাকশন</h3>
          <div className="mt-2 flex flex-wrap gap-2">{REACTIONS.map((r) => (<span key={r.k} className="badge b-gray">{r.e} {bn(d.reactions[r.k] ?? 0)}</span>))}</div>
        </div>
        <div className="card p-4">
          <h3 className="font-extrabold">✔️ ভেরিফাই আবেদন</h3>
          <p className="mt-2 text-2xl font-extrabold">{bn(d.verify_requests)}</p>
          <p className="muted text-xs">“ব্যবহারকারী” ট্যাব থেকে অনুমোদন দিন — মাইনিউজে নীল টিক দেখাবে।</p>
        </div>
      </div>
      <div className="card p-4">
        <h3 className="font-extrabold">✉️ মেসেঞ্জার</h3>
        <div className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <p>মোট মেসেজ: <b>{bn(d.chat.messages)}</b></p><p>আজকের মেসেজ: <b>{bn(d.chat.today)}</b></p>
          <p>আজ কথা বলেছে: <b>{bn(d.chat.chatters_today)}</b> জন</p><p>আজ দেওয়া পয়েন্ট: <b>{bn(d.chat.points_today)}</b></p>
          <p>মাসিক টাকা দেওয়া: <b>৳{bn(d.chat.paid)}</b></p><p>টাকা পেয়েছে (মাস): <b>{bn(d.chat.qualified)}</b></p><p>টাকা পায়নি (মাস): <b>{bn(d.chat.missed)}</b></p>
        </div>
      </div>
      <div className="card p-4">
        <h3 className="font-extrabold">🏆 সবচেয়ে বেশি ভিউ পাওয়া লেখক</h3>
        {d.top.length === 0 && <p className="muted mt-2 text-sm">এখনো কেউ নেই।</p>}
        <ol className="mt-2 space-y-1.5 text-sm">{d.top.map((t, i) => (<li key={t.id} className="flex items-center gap-2"><span className="w-5 text-center">{bn(i + 1)}</span><b className="min-w-0 flex-1 truncate">{t.name}{t.verified ? " ✓" : ""}</b><span className="muted">{bn(t.posts)} পোস্ট</span><span>👁️ {bn(t.views)}</span></li>))}</ol>
      </div>
    </div>
  );
}

function Pager({ page, pages, set }: { page: number; pages: number; set: (n: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <button className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => set(page - 1)}>← আগের</button>
      <span>{bn(page)} / {bn(pages)}</span>
      <button className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => set(page + 1)}>পরের →</button>
    </div>
  );
}

function PostsView() {
  const [status, setStatus] = useState<"all" | "visible" | "hidden" | "deleted">("all");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [q]);
  const { d, err, loading, reload } = useLive<{ posts: Row[]; total: number; page: number; pages: number }>(`/admin/news?status=${status}&page=${page}&per=20${term ? `&q=${encodeURIComponent(term)}` : ""}`);

  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error((e as Error).message || "ব্যর্থ"); } };
  const hide = (p: Row) => act(() => put(`/admin/news/${p.id}`, { status: p.status === "hidden" ? "visible" : "hidden" }), p.status === "hidden" ? "পোস্ট আবার দেখানো হচ্ছে" : "পোস্ট লুকানো হয়েছে");
  const remove = (p: Row) => { if (window.confirm("পোস্টটি মুছে ফেলবেন? ইউজাররা আর দেখবে না, তবে ডাটাবেসে থাকবে — এখান থেকে ফেরানো যাবে।")) act(() => del(`/admin/news/${p.id}`), "পোস্ট মুছে ফেলা হয়েছে (ফেরানো যাবে)"); };
  const restore = (p: Row) => act(() => post(`/admin/news/${p.id}/restore`), "পোস্ট ফেরানো হয়েছে");

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {([["all", "সব"], ["visible", "✅ দৃশ্যমান"], ["hidden", "🙈 লুকানো"], ["deleted", "🗑️ মুছে ফেলা"]] as const).map(([k, l]) => (
          <button key={k} className={`chip ${status === k ? "chip-on" : ""}`} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
        ))}
        <input className="input ml-auto max-w-xs" placeholder="লেখা, নাম বা আইডি খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && !d && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}
      <p className="muted mt-3 text-xs">মোট {bn(d?.total ?? 0)}টি</p>
      <div className="mt-2 space-y-3">
        {d?.posts.map((p) => (
          <div key={p.id} className={`card p-4 ${p.deleted ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge b-gray">#{p.id}</span>
              <b>{p.author.name}</b><span className="muted text-xs">{p.author.id}{p.author.verified ? " ✓" : ""}{p.author.blocked ? " · ব্লক" : ""}</span>
              {p.deleted ? <span className="badge b-red">🗑️ মুছে ফেলা</span> : p.status === "hidden" ? <span className="badge b-amber">🙈 লুকানো</span> : <span className="badge b-green">✅ দৃশ্যমান</span>}
              {p.shared_post_id && <span className="badge b-blue">🔁 শেয়ার #{p.shared_post_id}</span>}
              <span className="muted ml-auto text-xs" title={fdate(p.created_at)}>{timeAgo(p.created_at)}</span>
            </div>
            {p.body && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{p.body.length > 400 ? p.body.slice(0, 400) + "…" : p.body}</p>}
            {p.images.length > 0 && <div className="mt-2 flex gap-2">{p.images.map((u) => (/* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="" className="h-16 w-16 rounded-lg object-cover" />))}</div>}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <span>👁️ {bn(p.views)}</span><span>👍 {bn(p.likes)}</span><span>💬 {bn(p.comments)}</span><span>🔁 {bn(p.shares)}</span>
              {p.deleted && <span className="muted">মুছেছেন: {p.deleted_by ?? "—"} · {p.deleted_at ? fdate(p.deleted_at) : ""}</span>}
              <span className="ml-auto flex gap-2">
                {p.deleted ? <button className="btn btn-sm btn-gold" onClick={() => restore(p)}>♻️ ফেরান</button> : (
                  <>
                    <button className="btn btn-sm btn-ghost" onClick={() => hide(p)}>{p.status === "hidden" ? "👁️ দেখান" : "🙈 লুকান"}</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => remove(p)}>🗑️ মুছুন</button>
                  </>
                )}
              </span>
            </div>
          </div>
        ))}
        {!loading && d && d.posts.length === 0 && <div className="card p-8 text-center"><p className="text-3xl">📭</p><p className="muted mt-2">কোনো পোস্ট নেই।</p></div>}
      </div>
      <Pager page={page} pages={d?.pages ?? 1} set={setPage} />
    </div>
  );
}

function CommentsView() {
  const [status, setStatus] = useState<"all" | "live" | "deleted">("all");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [q]);
  const { d, err, loading, reload } = useLive<{ comments: Cm[]; total: number; page: number; pages: number }>(`/admin/news/comments?status=${status}&page=${page}${term ? `&q=${encodeURIComponent(term)}` : ""}`);
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error((e as Error).message || "ব্যর্থ"); } };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {([["all", "সব"], ["live", "💬 চালু"], ["deleted", "🗑️ মুছে ফেলা"]] as const).map(([k, l]) => (
          <button key={k} className={`chip ${status === k ? "chip-on" : ""}`} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
        ))}
        <input className="input ml-auto max-w-xs" placeholder="কমেন্ট, নাম বা আইডি খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && !d && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}
      <p className="muted mt-3 text-xs">মোট {bn(d?.total ?? 0)}টি</p>
      <div className="mt-2 space-y-3">
        {d?.comments.map((c) => (
          <div key={c.id} className={`card p-4 ${c.deleted ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge b-gray">👤 {c.author.name}</span>
              <span className="badge b-gray">পোস্ট #{c.post_id}</span>
              {c.parent_id && <span className="badge b-blue">↩ রিপ্লাই</span>}
              {c.deleted && <span className="badge b-red">🗑️ মুছে ফেলা</span>}
              <span className="muted ml-auto text-xs">{fdate(c.created_at)}</span>
              {c.deleted
                ? <button className="btn btn-sm btn-gold" onClick={() => act(() => post(`/admin/news/comments/${c.id}/restore`), "কমেন্ট ফেরানো হয়েছে")}>♻️ ফেরান</button>
                : <button className="btn btn-sm btn-ghost" onClick={() => { if (window.confirm("কমেন্টটি মুছে ফেলবেন? (ডাটাবেসে থাকবে, ফেরানো যাবে)")) act(() => del(`/admin/news/comments/${c.id}`), "কমেন্ট মুছে ফেলা হয়েছে"); }}>🗑️ মুছুন</button>}
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{c.body}</p>
            {c.deleted && <p className="muted mt-1 text-xs">মুছেছেন: {c.deleted_by ?? "—"}</p>}
          </div>
        ))}
        {!loading && d && d.comments.length === 0 && <div className="card p-8 text-center"><p className="text-3xl">💬</p><p className="muted mt-2">কোনো কমেন্ট নেই।</p></div>}
      </div>
      <Pager page={page} pages={d?.pages ?? 1} set={setPage} />
    </div>
  );
}

function SettingsView() {
  const [s, setS] = useState<Record<string, Setting> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<{ settings: Record<string, Setting> }>("/admin/news/settings", { silent: true }).then((r) => { setS(r.settings); setForm(Object.fromEntries(Object.entries(r.settings).map(([k, v]) => [k, String(v.value)]))); }).catch((e) => setErr((e as Error).message));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)]));
      const r = await put<{ settings: Record<string, Setting> }>("/admin/news/settings", body);
      setS(r.settings); toast.success("সেটিংস সেভ হয়েছে — সঙ্গে সঙ্গে চালু");
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  if (err) return <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>;
  if (!s) return <p className="muted text-sm">লোড হচ্ছে…</p>;
  return (
    <form onSubmit={save} className="card max-w-xl space-y-4 p-5">
      <h3 className="font-extrabold">⚙️ পোস্ট-সীমা ও পয়েন্টের দাম</h3>
      {Object.entries(s).map(([k, v]) => (
        <div key={k}>
          <label className="label" htmlFor={`ns-${k}`}>{LABELS[k]?.[0] ?? k}</label>
          <input id={`ns-${k}`} className="input" type="number" step={k === "rate_factor" || k === "chat_point_value" ? "0.01" : "1"} min={v.min} max={v.max} value={form[k] ?? ""} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
          <p className="muted mt-1 text-xs">{LABELS[k]?.[1]} · ডিফল্ট {bn(v.default)} · সীমা {bn(v.min)}–{bn(v.max)}</p>
        </div>
      ))}
      <button className="btn btn-gold" disabled={busy}>{busy ? "সেভ হচ্ছে…" : "💾 সেভ করুন"}</button>
    </form>
  );
}

function ChatView() {
  const [status, setStatus] = useState<"all" | "live" | "deleted">("all");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [q]);
  const { d, err, loading, reload } = useLive<{ messages: ChatRow[]; total: number; page: number; pages: number }>(`/admin/news/chat/messages?status=${status}&page=${page}${term ? `&q=${encodeURIComponent(term)}` : ""}`);
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error((e as Error).message || "ব্যর্থ"); } };
  return (
    <div>
      <p className="muted text-xs">⚠️ ব্যক্তিগত মেসেজ — শুধু অভিযোগ/স্প্যাম/অপব্যবহার দেখার জন্য ব্যবহার করুন। মুছলে ডাটাবেসে থাকে, ফেরানো যায়।</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {([["all", "সব"], ["live", "চালু"], ["deleted", "🗑️ মুছে ফেলা"]] as const).map(([k, l]) => (
          <button key={k} className={`chip ${status === k ? "chip-on" : ""}`} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
        ))}
        <input className="input ml-auto max-w-xs" placeholder="লেখা, নাম বা আইডি খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && !d && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}
      <p className="muted mt-3 text-xs">মোট {bn(d?.total ?? 0)}টি</p>
      <div className="mt-2 space-y-3">
        {d?.messages.map((m) => (
          <div key={m.id} className={`card p-4 ${m.deleted ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <b>{m.from.name}</b><span className="muted text-xs">{m.from.id}</span><span>→</span><b>{m.to.name}</b><span className="muted text-xs">{m.to.id}</span>
              {m.deleted && <span className="badge b-red">🗑️ মুছে ফেলা</span>}
              {m.pts > 0 && <span className="badge b-amber">+{bn(m.pts)} পয়েন্ট</span>}
              <span className="muted ml-auto text-xs">{fdate(m.created_at)}</span>
              {m.deleted
                ? <button className="btn btn-sm btn-gold" onClick={() => act(() => post(`/admin/news/chat/messages/${m.id}/restore`), "মেসেজ ফেরানো হয়েছে")}>♻️ ফেরান</button>
                : <button className="btn btn-sm btn-ghost" onClick={() => { if (window.confirm("মেসেজটি মুছে ফেলবেন? (ডাটাবেসে থাকবে, ফেরানো যাবে)")) act(() => del(`/admin/news/chat/messages/${m.id}`), "মেসেজ মুছে ফেলা হয়েছে"); }}>🗑️ মুছুন</button>}
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.body}</p>
          </div>
        ))}
        {!loading && d && d.messages.length === 0 && <div className="card p-8 text-center"><p className="text-3xl">✉️</p><p className="muted mt-2">কোনো মেসেজ নেই।</p></div>}
      </div>
      <Pager page={page} pages={d?.pages ?? 1} set={setPage} />
    </div>
  );
}

function PayoutsView() {
  const [status, setStatus] = useState<"all" | "paid" | "missed">("all");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const { d, err, loading, reload } = useLive<{ months: MonthRow[]; total: number; page: number; pages: number }>(`/admin/news/chat/months?status=${status}&page=${page}`);
  const settle = async () => {
    setBusy(true);
    try { const r = await post<{ users: number }>("/admin/news/chat/settle"); toast.success(`${bn(r.users)} জনের মাস-শেষের হিসাব চালানো হয়েছে`); reload(); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {([["all", "সব"], ["paid", "✅ টাকা পেয়েছে"], ["missed", "❌ পায়নি (দিন বাদ)"]] as const).map(([k, l]) => (
          <button key={k} className={`chip ${status === k ? "chip-on" : ""}`} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
        ))}
        <button className="btn btn-sm btn-gold ml-auto" disabled={busy} onClick={settle}>{busy ? "চলছে…" : "🔄 মাস-শেষের হিসাব এখনই চালান"}</button>
      </div>
      <p className="muted mt-2 text-xs">ইউজার মাইনিউজ খুললে নিজে নিজেও হিসাব হয়ে যায়। এই বাটন সবার হিসাব একসাথে চালায়।</p>
      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && !d && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}
      <div className="mt-3 space-y-2">
        {d?.months.map((m) => (
          <div key={m.id} className="card flex flex-wrap items-center gap-3 p-3 text-sm">
            <b className="min-w-0 flex-1 truncate">{m.user.name} <span className="muted text-xs">{m.user.id}</span></b>
            <span className="badge b-gray">{m.month}</span>
            <span>{bn(m.active_days)}/{bn(m.required_days)} দিন</span>
            <span>{bn(m.points)} পয়েন্ট</span>
            {m.qualified ? <span className="badge b-green">✅ ৳{bn(m.amount)}</span> : <span className="badge b-red">❌ পায়নি</span>}
          </div>
        ))}
        {!loading && d && d.months.length === 0 && <div className="card p-8 text-center"><p className="text-3xl">💰</p><p className="muted mt-2">এখনো কোনো মাসের হিসাব হয়নি।</p></div>}
      </div>
      <Pager page={page} pages={d?.pages ?? 1} set={setPage} />
    </div>
  );
}
