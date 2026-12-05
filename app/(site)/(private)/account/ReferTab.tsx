"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/Providers";
import { copyText } from "@/components/ShareBox";
import { api } from "@/lib/client";
import { fdate, REFERRAL_STATUS, tk } from "@/lib/format";
import { toast } from "@/lib/toast";

type Ref = { id: number; name: string; status: "pending" | "paid" | "fake" | string; bonus: number; date: string };
type Mine = { code: string; bonus: number; paid_amount: number; pending_amount: number; referrals: Ref[] };

/** অ্যাকাউন্ট → 🎁 রেফার: নিজের রেফার লিংক, বোনাস ও কে কে জয়েন করেছে তার অবস্থা */
export default function ReferTab() {
  const { user } = useAuth();
  const [d, setD] = useState<Mine | null>(null);
  const [busy, setBusy] = useState(true);
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    try { setD(await api<Mine>("/my/referrals", { silent: true })); } catch { setD(null); } finally { setBusy(false); }
  }, []);
  useEffect(() => { setOrigin(window.location.origin); load(); }, [load]);

  const code = d?.code ?? user?.id ?? "";
  const link = `${origin}/?refer=${code}`;
  const text = `My Shopings-এ জয়েন করুন — আমার রেফার লিংক:`;
  const copy = async () => ((await copyText(link)) ? toast.success("লিংক কপি হয়েছে") : toast.error("কপি করা যায়নি"));
  const share = async () => {
    if (typeof navigator.share === "function") { try { await navigator.share({ title: "My Shopings", text, url: link }); return; } catch { /* বাতিল */ } }
    copy();
  };

  const total = d?.referrals.length ?? 0;
  const bonus = d?.bonus ?? 5;

  return (
    <div className="space-y-5">
      <section className="card relative overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-8 -top-8 text-8xl opacity-10 floaty">🎁</div>
        <h2 className="text-xl font-extrabold">বন্ধুকে রেফার করুন, <span className="gold-text">প্রতি জনে {tk(bonus)}</span></h2>
        <p className="muted mt-1 text-sm">আপনার লিংকে কেউ রেজিস্ট্রেশন করলে যাচাইয়ের পর আপনি {tk(bonus)} বোনাস পাবেন। একই ডিভাইসে ভুয়া অ্যাকাউন্ট খুললে বোনাস বাতিল হয়।</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <input readOnly className="input min-w-0 flex-1 text-xs" value={link} onFocus={(e) => e.currentTarget.select()} aria-label="রেফার লিংক" />
          <button className="btn btn-sm" onClick={copy}>📋 কপি</button>
          <button className="btn btn-gold btn-sm" onClick={share}>↗ শেয়ার</button>
        </div>
        <p className="muted mt-2 text-xs">আপনার রেফার কোড: <b className="text-[var(--gold)]">{code}</b></p>
      </section>

      <div className="stagger grid grid-cols-3 gap-3 text-center">
        <div className="card min-w-0 p-2.5 sm:p-3"><p className="muted text-[11px] leading-tight sm:text-xs">মোট রেফার</p><p className="gold-text text-base font-extrabold sm:text-xl">{total.toLocaleString("bn-BD")}</p></div>
        <div className="card min-w-0 p-2.5 sm:p-3"><p className="muted text-[11px] leading-tight sm:text-xs">বোনাস পেয়েছেন</p><p className="text-base font-extrabold text-[var(--green)] sm:text-xl">{tk(d?.paid_amount ?? 0)}</p></div>
        <div className="card min-w-0 p-2.5 sm:p-3"><p className="muted text-[11px] leading-tight sm:text-xs">অপেক্ষমাণ</p><p className="text-base font-extrabold text-[var(--gold)] sm:text-xl">{tk(d?.pending_amount ?? 0)}</p></div>
      </div>

      <section className="card p-2">
        <h3 className="px-3 pb-1 pt-3 font-bold">আপনার রেফার তালিকা</h3>
        {busy ? (
          <p className="muted p-4 text-sm">লোড হচ্ছে…</p>
        ) : !d?.referrals.length ? (
          <div className="p-8 text-center"><p className="floaty text-4xl">🤝</p><p className="muted mt-2 text-sm">এখনও কেউ আপনার লিংকে জয়েন করেনি। উপরের লিংক বন্ধুদের পাঠান!</p></div>
        ) : (
          <ul className="divide-y divide-white/5">
            {d.referrals.map((r) => {
              const st = REFERRAL_STATUS[r.status] ?? { label: r.status, cls: "" };
              return (
                <li key={r.id} className="flex items-center gap-3 px-3 py-3">
                  <span className="set-ic">👤</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{r.name}</p><p className="muted text-xs">{fdate(r.date)}</p></div>
                  <div className="text-right"><span className={`badge ${st.cls}`}>{st.label}</span>{r.status === "paid" && <p className="mt-1 text-xs text-[var(--green)]">+{tk(r.bonus)}</p>}</div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
