"use client";

import Link from "next/link";
import { useAuth } from "./Providers";
import { useUnreadTotals } from "@/lib/unreadStore";

const bn = (n: number) => n.toLocaleString("bn-BD");

/** হোম পেজের ওপরে: "আপনার ৫টি নতুন মেসেজ এসেছে" (সাইটের মেসেজ ও অফার + চ্যাট) — না থাকলে কিছুই দেখায় না */
export default function UnreadBanner() {
  const { user } = useAuth();
  const { site, chat } = useUnreadTotals();
  const total = site + chat;
  if (!user || total <= 0) return null;
  return (
    <div role="status" aria-live="polite" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-[var(--gold)]/35 bg-gradient-to-r from-[var(--gold)]/15 via-white/[.04] to-fuchsia-500/10 px-4 py-3 text-sm shadow-lg">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--gold)]/20 text-xl" aria-hidden>📩</span>
      <b className="min-w-0 flex-1 basis-40">আপনার {bn(total)}টি নতুন মেসেজ এসেছে</b>
      <span className="flex flex-wrap gap-2">
        {site > 0 && <Link href="/account?tab=messages" className="btn btn-gold btn-sm">🔔 মেসেজ ও অফার ({bn(site)})</Link>}
        {chat > 0 && <Link href="/mynews/chat" className="btn btn-ghost btn-sm">💬 চ্যাট ({bn(chat)})</Link>}
      </span>
    </div>
  );
}
