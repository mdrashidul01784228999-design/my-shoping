"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, timeAgo } from "@/lib/mynews";
import FullscreenBtn from "./FullscreenBtn";

type GroupRow = { id: number; name: string; members: number; unread: number; last: { body: string; name: string; mine: boolean; at: string; id: number } | null };
type GMsg = { id: number; body: string; mine: boolean; at: string; uid: string; name: string; avatar?: string | null };
type GMember = { id: string; name: string; avatar?: string | null; verified?: boolean };
type GRoom = { group: { id: number; name: string; owner: boolean; owner_id?: string | null }; members: GMember[]; messages: GMsg[]; more: boolean };

const hm = (iso: string) => new Date(iso).toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit" });
const ids = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);

function LoginNeed({ next }: { next: string }) {
  return (
    <div className="mn-empty"><span className="text-4xl">👥</span><p className="mt-2 font-bold">গ্রুপ চ্যাটের জন্য লগইন করুন</p>
      <Link href={`/login?next=${next}`} className="mn-btn mn-btn-gold mn-btn-sm mt-3">লগইন করুন</Link></div>
  );
}

/** গ্রুপের তালিকা + নতুন গ্রুপ বানানো (সদস্যের আইডি যেমন U10001, কমা বা স্পেস দিয়ে আলাদা) */
export function GroupList() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [list, setList] = useState<GroupRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [mem, setMem] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!user) return;
    let off = false;
    const load = () => { if (document.visibilityState === "visible") api<{ groups: GroupRow[] }>("/my/groups", { silent: true }).then((r) => { if (!off) setList(r.groups); }).catch(() => { if (!off) setList((l) => l ?? []); }); };
    load();
    const t = setInterval(load, 4000);
    return () => { off = true; clearInterval(t); };
  }, [user]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const r = await post<{ id: number }>("/my/groups", { name: name.trim(), members: ids(mem) }, { silent: true });
      toast.success("গ্রুপ তৈরি হয়েছে");
      router.push(`/mynews/chat/groups/${r.id}`);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="mn-feed">
      <header className="mn-ph">
        <Link href="/mynews/chat" className="mn-x" aria-label="চ্যাটে ফিরুন">←</Link>
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-extrabold">👥 গ্রুপ চ্যাট</h1><p className="muted text-xs">বন্ধুদের নিয়ে গ্রুপে একসাথে কথা বলুন।</p></div>
        <FullscreenBtn />
      </header>
      {!user ? (loading ? <div className="mn-skel" /> : <LoginNeed next="/mynews/chat/groups" />) : (
        <>
          <button type="button" className="mn-btn mn-btn-gold mn-btn-sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? "✕ বন্ধ করুন" : "➕ নতুন গ্রুপ"}</button>
          {open && (
            <form onSubmit={create} className="mn-wrap grid gap-2 p-3">
              <input className="mn-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="গ্রুপের নাম" aria-label="গ্রুপের নাম" required />
              <input className="mn-in" value={mem} onChange={(e) => setMem(e.target.value)} placeholder="সদস্যের আইডি (যেমন U10001, U10002)" aria-label="সদস্যের আইডি" />
              {err && <p role="alert" className="text-xs text-[var(--red)]">⚠️ {err}</p>}
              <button className="mn-btn mn-btn-gold" disabled={busy || name.trim().length < 2}>{busy ? "তৈরি হচ্ছে…" : "গ্রুপ তৈরি করুন"}</button>
            </form>
          )}
          {list === null && <><div className="mn-skel !h-20" /><div className="mn-skel !h-20" /></>}
          {list !== null && list.length === 0 && <div className="mn-empty"><span className="text-4xl">👥</span><p className="mt-2 font-bold">এখনো কোনো গ্রুপ নেই</p><p className="muted mt-1 text-sm">উপরের ➕ বাটনে চেপে প্রথম গ্রুপ বানান।</p></div>}
          <ul className="grid gap-3">
            {(list ?? []).map((g) => (
              <li key={g.id} className="mn-wrap">
                <Link href={`/mynews/chat/groups/${g.id}`} className={`mn-thread ${g.unread ? "unread" : ""}`}>
                  <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-[var(--surface-2,#1e293b)] text-2xl" aria-hidden>👥</span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{g.name}</b>
                    <span className="mn-thread-last">{g.last ? `${g.last.mine ? "আপনি" : g.last.name}: ${g.last.body} · ${timeAgo(g.last.at)}` : `${bn(g.members)} জন সদস্য`}</span>
                  </span>
                  {g.unread > 0 && <span className="mn-unread-dot" aria-label={`${bn(g.unread)}টি না-পড়া`} />}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** একটি গ্রুপের চ্যাট: ২.৫ সেকেন্ডে নতুন মেসেজ, সদস্য তালিকা, সদস্য যোগ, গ্রুপ ছাড়া */
export function GroupRoom({ gid }: { gid: number }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [room, setRoom] = useState<GRoom | null>(null);
  const [msgs, setMsgs] = useState<GMsg[]>([]);
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState(false);
  const [add, setAdd] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastId = useRef(0);
  const inflight = useRef(false);

  const bottom = () => { const el = body.current; if (el) el.scrollTop = el.scrollHeight; };

  const load = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const first = lastId.current === 0;
      const r = await api<GRoom>(`/my/groups/${gid}${first ? "" : `?since=${lastId.current}`}`, { silent: true });
      setRoom((o) => ({ ...r, messages: [], more: o?.more ?? r.more }));
      if (first) setMore(r.more);
      if (r.messages.length) {
        lastId.current = Math.max(lastId.current, ...r.messages.map((m) => m.id));
        setMsgs((o) => { const have = new Set(o.map((m) => m.id)); return [...o, ...r.messages.filter((m) => !have.has(m.id))]; });
      }
      setErr("");
      window.dispatchEvent(new Event("mn:unread"));
    } catch (e) { setErr((e as Error).message); } finally { inflight.current = false; }
  }, [gid]);

  useEffect(() => {
    if (!user) return;
    lastId.current = 0; setMsgs([]);
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 2500);
    return () => clearInterval(t);
  }, [user, load]);

  const n = msgs.length;
  useEffect(() => { if (stick.current) bottom(); }, [n]);
  const onScroll = () => { const el = body.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120; };

  const older = async () => {
    const first = msgs[0]?.id; if (!first) return;
    const el = body.current, h = el?.scrollHeight ?? 0;
    try {
      const r = await api<GRoom>(`/my/groups/${gid}?before=${first}`, { silent: true });
      setMsgs((o) => [...r.messages, ...o]); setMore(r.more); stick.current = false;
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - h; });
    } catch { /* ignore */ }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const b = text.trim();
    if (!b || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await post<{ message: GMsg }>(`/my/groups/${gid}/send`, { body: b }, { silent: true });
      setText(""); stick.current = true;
      lastId.current = Math.max(lastId.current, r.message.id);
      setMsgs((o) => (o.some((m) => m.id === r.message.id) ? o : [...o, r.message]));
      requestAnimationFrame(bottom);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  const addMembers = async () => {
    const list = ids(add); if (!list.length) return;
    try { const r = await post<{ added: number }>(`/my/groups/${gid}/members`, { members: list }, { silent: true }); toast.success(r.added ? `${bn(r.added)} জন যোগ হয়েছে` : "নতুন কেউ যোগ হয়নি (আইডি ঠিক আছে?)"); setAdd(""); load(); }
    catch (x) { toast.error((x as Error).message); }
  };
  const leave = async () => {
    if (!confirm("এই গ্রুপ ছেড়ে যাবেন?")) return;
    try { await post(`/my/groups/${gid}/leave`, undefined, { silent: true }); router.push("/mynews/chat/groups"); }
    catch (x) { toast.error((x as Error).message); }
  };

  if (!user) return <div className="mn-feed">{loading ? <div className="mn-skel" /> : <LoginNeed next={`/mynews/chat/groups/${gid}`} />}</div>;
  if (err && !room) return (
    <div className="mn-feed"><div className="mn-empty"><span className="text-4xl">🚫</span><p className="mt-2 font-bold">{err}</p><Link href="/mynews/chat/groups" className="mn-btn mn-btn-sm mt-3">← গ্রুপের তালিকা</Link></div></div>
  );

  return (
    <div className="mn-chat mn-msgr-root">
      <header className="mn-chat-head">
        <Link href="/mynews/chat/groups" className="mn-x" aria-label="গ্রুপের তালিকা">←</Link>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => setInfo((v) => !v)} aria-expanded={info}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--surface-2,#1e293b)] text-xl" aria-hidden>👥</span>
          <span className="min-w-0"><b className="block truncate">{room?.group.name ?? "গ্রুপ"}</b><small className="mn-time">{room ? `${bn(room.members.length)} জন সদস্য · ট্যাপ করে দেখুন` : "লোড হচ্ছে…"}</small></span>
        </button>
        <FullscreenBtn />
      </header>

      {info && room && (
        <div className="mn-wrap grid max-h-[40dvh] gap-2 overflow-y-auto p-3" role="region" aria-label="গ্রুপের সদস্য">
          <ul className="grid gap-2">
            {room.members.map((m) => (
              <li key={m.id}><Link href={`/mynews/u/${m.id}`} className="flex items-center gap-2"><Avatar src={m.avatar} name={m.name} size={30} /><b className="truncate text-sm">{m.name}</b>{m.verified && <VerifiedBadge />}{room.group.owner_id === m.id && <small className="muted">· অ্যাডমিন</small>}</Link></li>
            ))}
          </ul>
          {room.group.owner && (
            <div className="flex gap-2"><input className="mn-in" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="নতুন সদস্যের আইডি (U10003, …)" aria-label="নতুন সদস্যের আইডি" /><button type="button" className="mn-btn mn-btn-gold mn-btn-sm" onClick={addMembers}>যোগ করুন</button></div>
          )}
          <button type="button" className="mn-btn mn-btn-sm text-[var(--red)]" onClick={leave}>🚪 গ্রুপ ছাড়ুন</button>
        </div>
      )}

      <div ref={body} onScroll={onScroll} className="mn-chat-body" aria-live="polite">
        {more && <button type="button" className="mn-btn mn-btn-sm mx-auto" onClick={older}>⬆️ আগের মেসেজ</button>}
        {room && msgs.length === 0 && <div className="mn-empty my-auto"><span className="text-4xl">👋</span><p className="mt-2 font-bold">গ্রুপে প্রথম মেসেজটি পাঠান</p></div>}
        {msgs.map((m, i) => {
          const grouped = i > 0 && msgs[i - 1].uid === m.uid;
          return (
            <div key={m.id} className={`mn-msg ${m.mine ? "me" : ""} ${grouped ? "g" : ""}`}>
              {!m.mine && (grouped ? <span className="mn-msg-av" /> : <span className="mn-msg-av"><Avatar src={m.avatar} name={m.name} size={28} /></span>)}
              <div className="mn-bub">
                {!m.mine && !grouped && <b className="block text-[11px] opacity-80">{m.name}</b>}
                <p>{m.body}</p>
                <small className="mn-mt">{hm(m.at)}</small>
              </div>
            </div>
          );
        })}
      </div>

      {err && room && <p role="alert" className="px-3 pb-1 text-xs text-[var(--red)]">⚠️ {err}</p>}
      <form onSubmit={send} className="mn-chat-form mn-msgr">
        <input className="mn-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="গ্রুপে মেসেজ লিখুন…" aria-label="গ্রুপে মেসেজ লিখুন" autoComplete="off" />
        <button className="mn-ic send" disabled={busy || !text.trim()} aria-label="পাঠান">{busy ? "…" : "➤"}</button>
      </form>
    </div>
  );
}
