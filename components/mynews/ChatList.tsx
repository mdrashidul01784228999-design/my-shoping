"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api } from "@/lib/client";
import { bn, seenText, timeAgo, type ChatThread } from "@/lib/mynews";
import AvDot from "./Presence";
import FullscreenBtn from "./FullscreenBtn";

/** মেসেঞ্জারের তালিকা: যাদের সাবস্ক্রাইব করেছেন তাদের সাথে মেসেজ (৬ সেকেন্ডে রিয়েলটাইম রিফ্রেশ) */
export default function ChatList() {
  const { user, loading } = useAuth();
  const me = user ?? null;
  const [list, setList] = useState<ChatThread[] | null>(null);
  const [q, setQ] = useState("");
  const path = usePathname() ?? "";

  useEffect(() => {
    if (!me) return;
    let off = false;
    const load = () => { if (document.visibilityState === "visible") api<{ threads: ChatThread[] }>("/my/chat/threads", { silent: true }).then((r) => { if (!off) setList(r.threads); }).catch(() => { if (!off) setList((l) => l ?? []); }); };
    load();
    const t = setInterval(load, 4000);
    document.addEventListener("visibilitychange", load);
    return () => { off = true; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [me]);

  if (!me) {
    return (
      <div className="mn-feed mn-listpane">
        {loading ? <div className="mn-skel" /> : (
          <div className="mn-empty"><span className="text-4xl">💬</span><p className="mt-2 font-bold">মেসেজ করতে লগইন করুন</p>
            <Link href="/login?next=/mynews/chat" className="mn-btn mn-btn-gold mn-btn-sm mt-3">লগইন করুন</Link></div>
        )}
      </div>
    );
  }

  const s = q.trim().toLowerCase();
  const shown = (list ?? []).filter((t) => !s || t.name.toLowerCase().includes(s) || t.id.toLowerCase().includes(s));
  return (
    <div className="mn-feed mn-listpane">
      <div className="mn-lp-top">
      <header className="mn-ph mn-lp-hd">
        <Link href="/mynews" className="mn-x mn-lp-back" aria-label="মাইনিউজে ফিরুন">←</Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">চ্যাটস</h1>
          <p className="muted text-xs">যাদের সাবস্ক্রাইব করেছেন (বা যারা আপনাকে করেছে) তাদের সাথে কথা বলা যায়।</p>
        </div>
        <Link href="/mynews/chat/groups" className="mn-x" aria-label="গ্রুপ চ্যাট" title="গ্রুপ চ্যাট">👥</Link>
        <FullscreenBtn />
      </header>
      {list !== null && !s && list.some((t) => t.online) && (
        <div className="mn-stories" aria-label="এখন অ্যাক্টিভ">
          {list.filter((t) => t.online).map((t) => (
            <Link key={t.id} href={`/mynews/chat/${t.id}`} className="mn-story">
              <AvDot online><Avatar src={t.avatar} name={t.name} size={52} /></AvDot>
              <small>{t.name.split(" ")[0]}</small>
            </Link>
          ))}
        </div>
      )}
      <input className="mn-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 নাম বা আইডি খুঁজুন…" aria-label="মেসেজ খুঁজুন" />
      </div>
      <div className="mn-lp-list">
      {list === null && <><div className="mn-skel !h-20" /><div className="mn-skel !h-20" /></>}
      {list !== null && shown.length === 0 && (
        <div className="mn-empty"><span className="text-4xl">🔔</span>
          <p className="mt-2 font-bold">{s ? "কাউকে পাওয়া যায়নি" : "এখনো কাউকে সাবস্ক্রাইব করেননি"}</p>
          {!s && <><p className="muted mt-1 text-sm">কোনো পোস্টের 🔔 সাবস্ক্রাইব বাটন চাপলেই তার সাথে মেসেজ করতে পারবেন।</p><Link href="/mynews" className="mn-btn mn-btn-gold mn-btn-sm mt-3">পোস্ট দেখুন</Link></>}
        </div>
      )}
      <ul className="grid gap-3">
        {shown.map((t) => (
          <li key={t.id} className="mn-wrap">
            <Link href={`/mynews/chat/${t.id}`} className={`mn-thread ${t.unread ? "unread" : ""} ${path === `/mynews/chat/${t.id}` ? "active" : ""}`}>
              <AvDot online={t.online}><span className="mn-av3d"><Avatar src={t.avatar} name={t.name} size={50} /></span></AvDot>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5"><b className="truncate">{t.name}</b>{t.verified && <VerifiedBadge />}</span>
                <span className={`mn-thread-last ${t.typing ? "typing" : ""}`}>{t.typing ? "✍️ লিখছে…" : t.last ? `${t.last.mine ? "আপনি: " : ""}${t.last.body || (t.last.audio ? "🎤 ভয়েস মেসেজ" : "📷 ছবি")}${" · "}${timeAgo(t.last.at)}` : `👋 ${seenText(t.online, t.last_seen)}`}</span>
              </span>
              {t.unread > 0 && <span className="mn-unread-dot" aria-label={`${bn(t.unread)}টি না-পড়া`} />}
            </Link>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
