"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api, del, post, uploadImage, uploadVoice } from "@/lib/client";
import { buzz, play } from "@/lib/mnSound";
import { toast } from "@/lib/toast";
import { bn, fileUrl, MSG_REACTIONS, seenText, type ChatMsg, type ChatPage, type NewsAuthorInfo } from "@/lib/mynews";
import AvDot from "./Presence";
import Portal from "./Portal";
import FullscreenBtn from "./FullscreenBtn";
import VoiceMsg from "./VoiceMsg";
import VoiceRecorderBar, { type VoiceResult } from "./VoiceRecorderBar";
import SubscribeButton from "./SubscribeButton";
import { useCall } from "@/components/call/CallProvider";
import { IcPhone, IcVideo } from "@/components/call/CallIcons";

const hm = (iso: string) => new Date(iso).toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit" });
/** শুধু ১-৩টি ইমোজি থাকলে মেসেঞ্জারের মতো বড় ইমোজি (ব্যাকগ্রাউন্ড ছাড়া) */
const emoOnly = (s: string) => {
  const t = s.trim();
  if (!t || t.length > 24 || !/^[\p{Extended_Pictographic}\u200d\ufe0f\s\u{1F3FB}-\u{1F3FF}]+$/u.test(t)) return false;
  return [...t].filter((c) => /\p{Extended_Pictographic}/u.test(c)).length <= 3;
};
const TRAY = ["😀", "😂", "🥰", "😍", "😘", "😎", "🤔", "😢", "😭", "😡", "👍", "👏", "🙏", "💪", "🔥", "🎉", "❤️", "💔", "😴", "🤝", "👌", "✌️", "😅", "🤗"];
/** একটা মেসেজের রিঅ্যাকশন [ধরন, সংখ্যা] — বেশি আগে */
const rxList = (m: ChatMsg): [string, number][] => (Array.isArray(m.reactions) || !m.reactions ? [] : Object.entries(m.reactions).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]));
const dayKey = (iso: string) => new Date(iso).toDateString();
const dayLabel = (iso: string) => {
  const d = new Date(iso), t = new Date();
  if (d.toDateString() === t.toDateString()) return "আজ";
  const y = new Date(t); y.setDate(t.getDate() - 1);
  return d.toDateString() === y.toDateString() ? "গতকাল" : d.toLocaleDateString("bn-BD", { day: "numeric", month: "long" });
};

/** একজনের সাথে ৩D চ্যাট: ৩ সেকেন্ডে রিয়েলটাইম, পড়ার টিক (✓✓), নিজের মেসেজ মোছা (সফট-ডিলিট) */
export default function ChatRoom({ uid }: { uid: string }) {
  const { user, loading } = useAuth();
  const me = user ?? null;
  const call = useCall();
  const [peer, setPeer] = useState<ChatPage["peer"] | null>(null);
  const [typing, setTyping] = useState(false);
  const [info, setInfo] = useState<NewsAuthorInfo | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[] | null>(null);
  const [more, setMore] = useState(false);
  const [readUpto, setReadUpto] = useState(0);
  const [canSend, setCanSend] = useState(true);
  const [lock, setLock] = useState<ChatPage["lock"]>(null);
  const [pts, setPts] = useState<{ today: number; cap: number } | null>(null);
  const [gain, setGain] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<number | null>(null);
  const [tray, setTray] = useState(false);
  const [pic, setPic] = useState<string | null>(null);   // পাঠানোর অপেক্ষায় থাকা ছবি
  const [upl, setUpl] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [recOn, setRecOn] = useState(false);                                   // ভয়েস রেকর্ড বার খোলা আছে কি
  const [vbusy, setVbusy] = useState(false);                                   // ভয়েস আপলোড/পাঠানো চলছে
  const [retry, setRetry] = useState<{ audio: string; audio_ms: number } | null>(null); // আপলোড হয়েছে কিন্তু পাঠানো যায়নি
  const fileRef = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastIn = useRef<number | null>(null);   // সবচেয়ে নতুন আসা মেসেজের আইডি (সাউন্ডের জন্য)
  const typedAt = useRef(0);
  const sending = useRef(false);               // দ্রুত দুবার চাপলে একই মেসেজ দুবার যাওয়া ঠেকায়
  const msgsRef = useRef<ChatMsg[] | null>(null);
  msgsRef.current = msgs;

  const bottom = () => { const el = body.current; if (el) el.scrollTop = el.scrollHeight; };

  /** শেষ ৩০টি আনে; আগে থেকে লোড করা পুরনোগুলো রাখে, নতুন বসায়, মুছে ফেলা সরায় */
  // নোটিফিকেশনের "রিপ্লাই" বাটন (?reply=1) চাপলে সরাসরি লেখার ঘরে কার্সার
  useEffect(() => {
    if (typeof window === "undefined" || !/[?&]reply=1/.test(window.location.search)) return;
    const t = setTimeout(() => { (document.querySelector(".mn-chat textarea, .mn-chat input[type=text]") as HTMLElement | null)?.focus(); }, 700);
    return () => clearTimeout(t);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api<ChatPage>(`/my/chat/${uid}`, { silent: true });
      setPeer(r.peer); setCanSend(r.can_send); setLock(r.lock); setReadUpto(r.read_upto); setTyping(r.typing);
      const inc = r.messages.filter((m) => !m.mine).map((m) => m.id);
      const top = inc.length ? Math.max(...inc) : 0;
      if (lastIn.current !== null && top > lastIn.current) { play("recv"); buzz(20); }
      if (lastIn.current === null || top > lastIn.current) lastIn.current = top;
      setMsgs((old) => {
        if (!old) { setMore(r.more); return r.messages; }
        const first = r.messages[0]?.id ?? Infinity;
        const keep = old.filter((m) => m.id < first);
        return [...keep, ...r.messages];
      });
      window.dispatchEvent(new Event("mn:unread"));
    } catch (e) { setErr((e as Error).message); setMsgs((m) => m ?? []); }
  }, [uid]);

  useEffect(() => {
    if (!me) return;
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 2000);
    return () => clearInterval(t);
  }, [me, load]);

  useEffect(() => {
    if (!me) return;
    api<NewsAuthorInfo>(`/news/author/${uid}`, { silent: true }).then(setInfo).catch(() => {});
  }, [me, uid, canSend]);

  // নতুন মেসেজ এলে (আর আমি নিচের কাছেই থাকলে) নিচে স্ক্রল
  const n = msgs?.length ?? 0;
  const lastId = msgs && msgs.length ? msgs[msgs.length - 1].id : 0;
  useEffect(() => { if (stick.current) bottom(); }, [n, lastId, typing]);

  const lastMineId = msgs ? [...msgs].reverse().find((x) => x.mine)?.id ?? 0 : 0;
  const onScroll = () => { const el = body.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120; };

  const older = async () => {
    const first = msgsRef.current?.[0]?.id;
    if (!first) return;
    const el = body.current, h = el?.scrollHeight ?? 0;
    try {
      const r = await api<ChatPage>(`/my/chat/${uid}?before=${first}`, { silent: true });
      setMsgs((o) => [...r.messages, ...(o ?? [])]); setMore(r.more); stick.current = false;
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - h; });
    } catch { /* ignore */ }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (await sendBody(t, pic)) setText((cur) => (cur.trim() === t ? "" : cur)); // পাঠানোর সময় নতুন লেখা শুরু করলে সেটা মুছবে না
  };
  const pickPic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUpl(true); setErr("");
    try { setPic(await uploadImage(f, "/my/upload")); } catch (x) { setErr((x as Error).message); } finally { setUpl(false); }
  };
  const sendBody = async (b: string, img?: string | null, voice?: { audio: string; audio_ms: number }): Promise<boolean> => {
    if ((!b && !img && !voice) || busy || sending.current) return false;
    sending.current = true; setBusy(true); setErr("");
    try {
      const r = await post<{ message: ChatMsg; points?: { earned: number; today: number; cap: number } }>(`/my/chat/${uid}`, { body: b || undefined, image: img || undefined, ...(voice ?? {}) }, { silent: true });
      if (r.points) { setPts({ today: r.points.today, cap: r.points.cap }); if (r.points.earned > 0) { setGain(r.points.earned); setTimeout(() => setGain(0), 1600); window.dispatchEvent(new Event("mn:earn")); } }
      setMsgs((o) => [...(o ?? []).filter((m) => m.id !== r.message.id), r.message]); if (img) setPic(null); setTray(false); stick.current = true; typedAt.current = 0; play("send"); buzz(12);
      requestAnimationFrame(bottom);
      return true;
    } catch (x) { setErr((x as Error).message); return false; } finally { sending.current = false; setBusy(false); }
  };

  /** ভয়েস রেকর্ড শেষ → আপলোড → মেসেজ হিসেবে পাঠানো (পাঠানো না গেলে "আবার পাঠান" বাটন আসে, রেকর্ড হারায় না) */
  const onVoice = async (r: VoiceResult) => {
    setVbusy(true); setErr("");
    let url = "";
    try { url = await uploadVoice(r.blob, r.mime); } catch (x) { setErr((x as Error).message); setRecOn(false); setVbusy(false); return; }
    const v = { audio: url, audio_ms: Math.min(185000, Math.max(500, Math.round(r.ms))) };
    const ok = await sendBody("", null, v);
    if (!ok) setRetry(v);
    setRecOn(false); setVbusy(false);
  };

  /** লেখার সময় ২.৫ সেকেন্ডে একবার "লিখছে…" জানায় */
  const onType = (v: string) => {
    setText(v);
    const now = Date.now();
    if (v.trim() && canSend && now - typedAt.current > 2500) { typedAt.current = now; post(`/my/chat/${uid}/typing`, undefined, { silent: true }).catch(() => {}); }
  };

  /** রিঅ্যাকশন: সঙ্গে সঙ্গে দেখায় (আশাবাদী আপডেট), পরে সার্ভারের হিসাব বসায়; একই ইমোজি আবার চাপলে সরে যায় */
  const react = async (m: ChatMsg, type: string) => {
    setSel(null);
    const next = m.my === type ? null : type;
    const apply = (reactions: Record<string, number>, my: string | null) => setMsgs((o) => (o ?? []).map((x) => (x.id === m.id ? { ...x, reactions, my } : x)));
    const cur: Record<string, number> = { ...(Array.isArray(m.reactions) ? {} : m.reactions ?? {}) };
    if (m.my) { cur[m.my] = (cur[m.my] ?? 1) - 1; if (cur[m.my] <= 0) delete cur[m.my]; }
    if (next) cur[next] = (cur[next] ?? 0) + 1;
    apply(cur, next); buzz(10);
    try {
      const r = await post<{ reactions: Record<string, number> | []; my: string | null }>(`/my/chat/message/${m.id}/react`, { type: next }, { silent: true });
      apply(Array.isArray(r.reactions) ? {} : r.reactions, r.my);
    } catch (x) { apply(Array.isArray(m.reactions) ? {} : m.reactions ?? {}, m.my ?? null); toast.error((x as Error).message); }
  };

  // বাইরে চাপলে রিঅ্যাকশন বার বন্ধ
  useEffect(() => {
    if (sel === null) return;
    const close = (e: Event) => { if (!(e.target as Element | null)?.closest?.(".mn-bub")) setSel(null); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [sel]);

  const remove = async (m: ChatMsg) => {
    setSel(null);
    if (!confirm("এই মেসেজ মুছে ফেলবেন? দুজনের কাছেই আর দেখা যাবে না।")) return;
    try { await del(`/my/chat/message/${m.id}`, { silent: true }); setMsgs((o) => (o ?? []).filter((x) => x.id !== m.id)); toast.success("মেসেজ মুছে গেছে"); }
    catch (x) { toast.error((x as Error).message); }
  };

  if (!me) {
    return (
      <div className="mn-feed">
        {loading ? <div className="mn-skel" /> : <div className="mn-empty"><span className="text-4xl">💬</span><p className="mt-2 font-bold">মেসেজ করতে লগইন করুন</p><Link href={`/login?next=/mynews/chat/${uid}`} className="mn-btn mn-btn-gold mn-btn-sm mt-3">লগইন করুন</Link></div>}
      </div>
    );
  }

  const p = peer ?? (info ? { id: info.id, name: info.name, avatar: info.avatar, verified: info.verified } : null);
  return (
    <div className="mn-chat mn-msgr-root">
      <header className="mn-chat-head">
        <Link href="/mynews/chat" className="mn-x" aria-label="মেসেজের তালিকা">←</Link>
        {p ? (
          <Link href={`/mynews/u/${p.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <AvDot online={peer?.online ?? info?.online}><span className="mn-av3d"><Avatar src={p.avatar} name={p.name} size={40} /></span></AvDot>
            <span className="min-w-0"><b className="flex items-center gap-1.5 truncate">{p.name}{p.verified && <VerifiedBadge />}</b>
              <small className={`mn-time mn-status ${typing ? "typing" : (peer?.online ?? info?.online) ? "on" : ""}`}>{typing ? "✍️ লিখছে…" : seenText(peer?.online ?? info?.online, peer?.last_seen ?? info?.last_seen)}</small></span>
          </Link>
        ) : <span className="flex-1" />}
        <button type="button" className="mn-x" disabled={!canSend || call.phase !== "idle"} title={canSend ? "অডিও কল" : "কল করতে সাবস্ক্রাইব সম্পর্ক লাগে"} aria-label="অডিও কল করুন" onClick={() => call.startCall(uid, "audio", { name: p?.name, avatar: p?.avatar })}><IcPhone size={19} /></button>
        <button type="button" className="mn-x" disabled={!canSend || call.phase !== "idle"} title={canSend ? "ভিডিও কল" : "কল করতে সাবস্ক্রাইব সম্পর্ক লাগে"} aria-label="ভিডিও কল করুন" onClick={() => call.startCall(uid, "video", { name: p?.name, avatar: p?.avatar })}><IcVideo size={20} /></button>
        <FullscreenBtn />
        {pts && <span className="mn-chip amber relative" title="আজকের মেসেঞ্জার পয়েন্ট">💬 {bn(pts.today)}/{bn(pts.cap)}{gain > 0 && <b className="mn-plus">+{bn(gain)}</b>}</span>}
        {info && !info.mine && <SubscribeButton author={info} me={me} onChange={(_, s) => setInfo((x) => (x ? { ...x, ...s } : x))} />}
      </header>

      <div ref={body} onScroll={onScroll} className="mn-chat-body" aria-live="polite">
        {msgs === null && <div className="mn-skel !h-24" />}
        {more && <button type="button" className="mn-btn mn-btn-sm mx-auto" onClick={older}>⬆️ আগের মেসেজ</button>}
        {msgs && msgs.length === 0 && !err && <div className="mn-empty my-auto"><span className="text-4xl">👋</span><p className="mt-2 font-bold">কথা শুরু করুন</p><p className="muted text-sm">{p?.name}-কে প্রথম মেসেজটি পাঠান।</p></div>}
        {msgs?.map((m, i) => {
          const newDay = i === 0 || dayKey(msgs[i - 1].at) !== dayKey(m.at);
          const grouped = i > 0 && !newDay && msgs[i - 1].mine === m.mine;
          const nextSame = i < msgs.length - 1 && dayKey(msgs[i + 1].at) === dayKey(m.at) && msgs[i + 1].mine === m.mine;
          const lastMine = m.mine && m.id === lastMineId;
          return (
            <div key={m.id} className="contents">
              {newDay && <p className="mn-day"><span>{dayLabel(m.at)}</span></p>}
              <div className={`mn-msg ${m.mine ? "me" : ""} ${grouped ? "g" : ""} ${nextSame ? "ng" : ""}`}>
                {!m.mine && !nextSame && <span className="mn-msg-av"><Avatar src={p?.avatar} name={p?.name} size={28} /></span>}
                {!m.mine && nextSame && <span className="mn-msg-av" />}
                <div className={`mn-bub ${rxList(m).length ? "has-rx" : ""} ${!m.image && emoOnly(m.body) ? "emo" : ""} ${m.image && !m.body ? "pic-only" : ""} ${m.image ? "has-pic" : ""} ${m.audio ? "voice" : ""}`} onClick={() => setSel(sel === m.id ? null : m.id)} onDoubleClick={() => react(m, "love")} role="button" tabIndex={0} aria-label="রিঅ্যাকশন দিন"
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(sel === m.id ? null : m.id); } }}>
                  {m.image && <img src={fileUrl(m.image)} alt="পাঠানো ছবি" className="mn-pic" decoding="async" onLoad={() => { if (stick.current) bottom(); }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.opacity = ".35"; }} onClick={(e) => { e.stopPropagation(); setZoom(m.image!); }} />}
                  {m.audio && <VoiceMsg id={m.id} src={fileUrl(m.audio)} ms={m.audio_ms ?? 0} mine={m.mine} />}
                  {m.body && <p>{m.body}</p>}
                  {rxList(m).length > 0 && (
                    <span className={`mn-rx ${m.my ? "mine" : ""}`} title={rxList(m).map(([t, c]) => `${MSG_REACTIONS.find((x) => x.type === t)?.emoji ?? ""} ${c}`).join("  ")}>
                      {rxList(m).slice(0, 3).map(([t]) => <i key={t}>{MSG_REACTIONS.find((x) => x.type === t)?.emoji}</i>)}
                      {rxList(m).reduce((s, [, c]) => s + c, 0) > 1 && <b>{bn(rxList(m).reduce((s, [, c]) => s + c, 0))}</b>}
                    </span>
                  )}
                  {sel === m.id && (
                    <span className={`mn-rbar ${m.mine ? "r" : "l"}`} role="menu">
                      {MSG_REACTIONS.map((x) => (
                        <button key={x.type} type="button" role="menuitem" className={m.my === x.type ? "on" : ""} title={x.label} aria-label={x.label} onClick={(e) => { e.stopPropagation(); react(m, x.type); }}>{x.emoji}</button>
                      ))}
                      {m.mine && <button type="button" role="menuitem" className="del" title="মুছুন" aria-label="মুছুন" onClick={(e) => { e.stopPropagation(); remove(m); }}>🗑️</button>}
                    </span>
                  )}
                </div>
              </div>
              {sel === m.id && <small className={`mn-mt ${m.mine ? "me" : ""}`}>{hm(m.at)}</small>}
              {lastMine && (
                <small className="mn-seen">
                  {m.id <= readUpto ? <span title="দেখেছে" className="mn-seen-av"><Avatar src={p?.avatar} name={p?.name} size={15} /></span> : "✓ পাঠানো হয়েছে"}
                </small>
              )}
            </div>
          );
        })}
        {typing && (
          <div className="mn-msg">
            <span className="mn-msg-av"><Avatar src={p?.avatar} name={p?.name} size={28} /></span>
            <div className="mn-bub mn-typing" aria-label="লিখছে"><i /><i /><i /></div>
          </div>
        )}
      </div>

      {zoom && (
        <Portal>
        <div className="mn-zoom" role="dialog" aria-label="ছবি" onClick={() => setZoom(null)}>
          <img src={fileUrl(zoom)} alt="বড় ছবি" />
          <button type="button" aria-label="বন্ধ করুন">✕</button>
        </div>
        </Portal>
      )}
      {err && <p role="alert" className="px-3 pb-1 text-xs text-[var(--red)]">⚠️ {err}</p>}
      {retry && !recOn && (
        <p className="mn-vretry">🎤 ভয়েস পাঠানো যায়নি
          <button type="button" disabled={busy} onClick={async () => { if (await sendBody("", null, retry)) setRetry(null); }}>↻ আবার পাঠান</button>
          <button type="button" onClick={() => setRetry(null)} aria-label="বাদ দিন">✕</button>
        </p>
      )}
      {canSend ? (
        <>
          {pic && !recOn && (
            <div className="mn-pending">
              <img src={fileUrl(pic)} alt="পাঠানোর ছবি" />
              <button type="button" onClick={() => setPic(null)} aria-label="ছবি সরান">✕</button>
              <small>ছবি তৈরি — ক্যাপশন লিখে বা সরাসরি ➤ চাপুন</small>
            </div>
          )}
          {tray && !recOn && (
            <div className="mn-etray" role="group" aria-label="ইমোজি">
              {TRAY.map((e) => <button key={e} type="button" onClick={() => onType(text + e)} aria-label={e}>{e}</button>)}
            </div>
          )}
          {recOn ? (
            <VoiceRecorderBar sending={vbusy} onDone={onVoice} onCancel={() => setRecOn(false)} onError={(m) => { setErr(m); setRecOn(false); }} />
          ) : (
          <form onSubmit={send} className="mn-chat-form mn-msgr">
            <button type="button" className="mn-ic mic" disabled={upl || busy || vbusy} onClick={() => { setErr(""); setRetry(null); setTray(false); setRecOn(true); }} aria-label="ভয়েস রেকর্ড করুন" title="ভয়েস রেকর্ড করুন">🎤</button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickPic} />
            <button type="button" className="mn-ic" disabled={upl || busy} onClick={() => fileRef.current?.click()} aria-label="ছবি পাঠান" title="ছবি পাঠান">{upl ? "⏳" : "🖼️"}</button>
            <button type="button" className={`mn-ic ${tray ? "on" : ""}`} onClick={() => setTray((t) => !t)} aria-label="ইমোজি" aria-pressed={tray}>😊</button>
            <input className="mn-in" value={text} onChange={(e) => onType(e.target.value)} maxLength={1000} placeholder="মেসেজ লিখুন…" aria-label="মেসেজ লিখুন" autoComplete="off" />
            {(text.trim() || pic)
              ? <button className="mn-ic send" disabled={busy} aria-label="পাঠান">{busy ? "…" : "➤"}</button>
              : <button type="button" className="mn-ic like" disabled={busy} onClick={() => sendBody("👍")} aria-label="লাইক পাঠান">👍</button>}
          </form>
          )}
        </>
      ) : (
        <div className="mn-chat-lock">
          {lock === "closed" ? (
            <p className="text-sm font-bold">🚫 {p?.name ?? "এই ইউজার"} এখন নতুন মেসেজ নিচ্ছেন না</p>
          ) : (
            <>
              <p className="text-sm font-bold">🔒 মেসেজ করতে {p?.name ?? "এই অ্যাকাউন্ট"}-কে সাবস্ক্রাইব করুন</p>
              {info && !info.mine && <SubscribeButton big author={info} me={me} onChange={(_, s) => { setInfo((x) => (x ? { ...x, ...s } : x)); load(); }} />}
              <span className="muted text-xs">{bn(info?.subscribers ?? 0)} জন সাবস্ক্রাইবার</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
