"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { post, uploadImage } from "@/lib/client";
import type { User } from "@/lib/format";
import { toast } from "@/lib/toast";
import Portal from "./Portal";
import { bn, fileUrl, type NewsEarn, type NewsPost } from "@/lib/mynews";

/** নতুন পোস্ট (নিচ থেকে ওঠা শীট): লেখা + সর্বোচ্চ ৪টি ছবি। দিনে সীমিত সংখ্যক পোস্ট (ডিফল্ট ২টি) */
export default function Composer({ me, earn, open, onClose, onPosted }: { me: User | null; earn: NewsEarn | null; open: boolean; onClose: () => void; onPosted: (p: NewsPost) => void }) {
  const [text, setText] = useState("");
  const [imgs, setImgs] = useState<string[]>([]);
  const [up, setUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open, onClose]);

  if (!open) return null;

  const left = earn ? Math.max(0, earn.limits.max_posts - earn.limits.posts_today) : null;
  const max = earn?.limits.max_posts;
  const full = left !== null && left <= 0;

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4 - imgs.length);
    e.target.value = "";
    if (!files.length) return;
    setUp(true); setErr("");
    const got: string[] = [];
    for (const f of files) {
      try { got.push(await uploadImage(f, "/my/upload")); } catch (x) { setErr((x as Error).message); break; }
    }
    setImgs((a) => [...a, ...got].slice(0, 4)); setUp(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (full) return setErr(`আজকের পোস্টের সীমা (দিনে ${bn(max ?? 0)}টি) শেষ — কাল আবার পোস্ট করুন`);
    if (!text.trim() && !imgs.length) return setErr("কিছু লিখুন অথবা একটি ছবি দিন");
    setBusy(true);
    try {
      const p = await post<NewsPost>("/news", { body: text.trim() || undefined, images: imgs }, { silent: true });
      setText(""); setImgs([]); onPosted(p); onClose(); toast.success("পোস্ট হয়েছে 🎉");
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <Portal>
    <div className="mn-modal" role="dialog" aria-modal="true" aria-label="নতুন পোস্ট" onClick={onClose}>
      <div className="mn-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mn-grab" aria-hidden />
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold">✍️ নতুন পোস্ট</h2><button type="button" className="mn-x" onClick={onClose} aria-label="বন্ধ করুন">✕</button></div>

        {!me ? (
          <div className="text-center">
            <p className="font-bold">পোস্ট করতে লগইন করুন</p>
            <p className="muted mt-1 text-sm">কেউ আপনার পোস্ট দেখলে পয়েন্ট পাবেন, রাত ১২টার পর টাকা হয়ে জমা হবে।</p>
            <div className="mt-4 flex justify-center gap-2"><Link href="/login?next=/mynews" className="mn-btn mn-btn-gold">লগইন</Link><Link href="/register" className="mn-btn">রেজিস্ট্রেশন</Link></div>
          </div>
        ) : (
          <form onSubmit={submit} aria-label="নতুন পোস্ট">
            {left !== null && (
              <p className={`mn-limit ${full ? "full" : ""}`}>{full ? `⛔ আজকের ${bn(max ?? 0)}টি পোস্ট শেষ — কাল আবার পোস্ট করুন` : `📝 আজ আর ${bn(left)}টি পোস্ট করতে পারবেন (দিনে ${bn(max ?? 0)}টি)`}</p>
            )}
            <div className="mt-2 flex items-start gap-3">
              <Avatar src={me.avatar} name={me.name} size={42} />
              <div className="min-w-0 flex-1">
                <textarea className="mn-ta" value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} rows={5} autoFocus disabled={full} placeholder={`${me.name}, আপনার মনে কী আছে?`} aria-label="পোস্টের লেখা" />
                {imgs.length > 0 && (
                  <div className="mn-thumbs">
                    {imgs.map((u, i) => (
                      <div key={u} className="mn-thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={fileUrl(u)} alt={`ছবি ${i + 1}`} />
                        <button type="button" aria-label="ছবি সরান" onClick={() => setImgs((a) => a.filter((_, j) => j !== i))}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {err && <p role="alert" className="mt-2 text-sm text-[var(--red)]">⚠️ {err}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
                <button type="button" className="mn-btn mn-btn-sm" disabled={up || imgs.length >= 4 || full} onClick={() => file.current?.click()}>{up ? "আপলোড হচ্ছে…" : `🖼️ ছবি (${bn(imgs.length)}/৪)`}</button>
                <span className="muted text-xs">{bn(text.length)}/৩০০০</span>
              </div>
              <button className="mn-btn mn-btn-gold" disabled={busy || up || full || (!text.trim() && !imgs.length)}>{busy ? "পোস্ট হচ্ছে…" : "📤 পোস্ট করুন"}</button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
