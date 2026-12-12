"use client";

import { useEffect, useState } from "react";
import { post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/notify";

/** মেনুর "🔔 মোবাইল নোটিফিকেশন: চালু/বন্ধ" সুইচ — চালু করলে সঙ্গে সঙ্গে একটা টেস্ট নোটিফিকেশন যায় */
export default function NotifyToggle({ className = "" }: { className?: string }) {
  const [st, setSt] = useState<PushState | "load">("load");
  const [busy, setBusy] = useState(false);
  useEffect(() => { void pushState().then(setSt); }, []);
  if (st === "load") return null;

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    if (st === "on") { await disablePush(); setSt("off"); toast.success("মোবাইল নোটিফিকেশন বন্ধ করা হয়েছে"); }
    else {
      const r = await enablePush();
      if (!r.ok) toast.error(r.msg);
      else {
        setSt("on");
        const t = await post<{ devices: number; sent: number }>("/my/push/test", undefined, { silent: true }).catch(() => null);
        if (t && t.sent > 0) toast.success("🔔 চালু হয়েছে — একটা টেস্ট নোটিফিকেশন পাঠানো হলো");
        else toast.success("চালু হয়েছে। টেস্ট নোটিফিকেশন না এলে সার্ভারে PHP openssl/curl এক্সটেনশন দেখুন");
      }
    }
    setBusy(false);
  };
  const label = st === "unsupported" ? "এই ডিভাইসে পুশ চলে না" : st === "denied" ? "ব্রাউজারে বন্ধ (🔒 থেকে চালু করুন)" : st === "on" ? "চালু ✓" : "বন্ধ";
  return (
    <button type="button" className={`block w-full rounded-lg px-3 py-2.5 text-left hover:bg-white/5 ${className}`} onClick={toggle} disabled={busy || st === "denied"} aria-pressed={st === "on"}>
      📲 মোবাইল নোটিফিকেশন: <b className={st === "on" ? "text-[var(--green,#34d399)]" : "muted"}>{busy ? "…" : label}</b>
    </button>
  );
}
