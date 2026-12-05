"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, post } from "@/lib/client";
import { fdate, MESSAGE_TYPES } from "@/lib/format";

type Msg = { id: number; type: string; title: string; body: string; link: string | null; expires_at: string | null; created_at: string; read: boolean };

/** ইউজারের মেসেজ বক্স: অফার, ওয়ার্নিং ও তথ্য। খুলে একটু পরে নিজে নিজে "পড়া হয়েছে" হয়। */
export default function MessagesTab() {
  const [list, setList] = useState<Msg[] | null>(null);
  const fresh = useRef<Set<number>>(new Set()); // এই ভিজিটে যেগুলো নতুন ছিল — হাইলাইট থাকবে
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: Msg[] }>("/my/messages", { silent: true });
      r.messages.forEach((m) => { if (!m.read) fresh.current.add(m.id); });
      setList(r.messages);
      if (r.messages.some((m) => !m.read)) {
        // ২ সেকেন্ড পরে সব পড়া হয়েছে চিহ্নিত (হেডারের 🔔 সংখ্যাও কমে যাবে)
        setTimeout(async () => { try { await post("/my/messages/read-all", undefined, { silent: true }); window.dispatchEvent(new Event("ms-messages")); } catch { /* ignore */ } }, 2000);
      }
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (err) return <p className="text-sm text-[var(--red)]">{err}</p>;
  if (!list) return <p className="muted">লোড হচ্ছে…</p>;
  if (!list.length) return <div className="card p-8 text-center"><p className="text-4xl">🔔</p><p className="muted mt-2">কোনো মেসেজ নেই। অফার বা জরুরি তথ্য এলে এখানে দেখতে পাবেন।</p></div>;

  return (
    <div className="space-y-3">
      {list.map((m) => {
        const t = MESSAGE_TYPES[m.type] ?? MESSAGE_TYPES.info;
        const isNew = fresh.current.has(m.id);
        const external = m.link && /^https?:\/\//i.test(m.link);
        return (
          <article key={m.id} className={`card p-4 ${isNew ? "ring-1 ring-[var(--gold)]/60" : ""} ${m.type === "warning" ? "border-red-400/40" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${t.cls}`}>{t.icon} {t.label}</span>
              {isNew && <span className="badge b-amber">নতুন</span>}
              <span className="muted ml-auto text-xs">{fdate(m.created_at)}</span>
            </div>
            <h2 className="mt-2 font-bold">{m.title}</h2>
            <p className="muted mt-1 whitespace-pre-line text-sm leading-6">{m.body}</p>
            {m.expires_at && <p className="mt-2 text-xs text-[var(--gold)]">⏳ মেয়াদ: {fdate(m.expires_at)} পর্যন্ত</p>}
            {m.link && (external
              ? <a href={m.link} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-sm mt-3 inline-flex">দেখুন →</a>
              : <Link href={m.link} className="btn btn-sm mt-3 inline-flex">দেখুন →</Link>)}
          </article>
        );
      })}
    </div>
  );
}
