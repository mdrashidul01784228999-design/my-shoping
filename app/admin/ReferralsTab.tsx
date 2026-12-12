"use client";

import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate, REFERRAL_STATUS, RISK, tk } from "@/lib/format";

type R = {
  id: number; status: string; risk: string; signal_labels: string[]; bonus: number; admin_note: string | null; created_at: string;
  referrer: { id: string; name: string; phone: string | null } | null;
  referred: { id: string; name: string; phone: string | null; is_blocked: boolean; orders: number; products: number; device_accounts?: number } | null;
};

/** রেফার ফেক-চেক: সন্দেহের কারণ দেখে "সত্যি → বোনাস দিন" বা "ফেক" (চাইলে অ্যাকাউন্ট ব্লকসহ) */
export default function ReferralsTab() {
  const [list, setList] = useState<R[]>([]);
  const [status, setStatus] = useState("pending");
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try { setList((await api(`/admin/referrals${status ? `?status=${status}` : ""}`, { silent: true })).referrals); setErr(""); } catch (e) { setErr((e as Error).message); }
  }, [status]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const review = async (r: R, to: "paid" | "fake", block = false) => {
    const msg = to === "paid" ? `${r.referrer?.name} কে ${tk(r.bonus)} বোনাস দেবেন?` : `এটি ফেক হিসেবে চিহ্নিত করবেন?${block ? "\nনতুন অ্যাকাউন্টটিও ব্লক হবে।" : ""} (বোনাস দেওয়া হবে না)`;
    if (!confirm(msg)) return;
    setBusy(r.id);
    try { await put(`/admin/referrals/${r.id}`, { status: to, block_referred: block || undefined }); toast.success(to === "paid" ? "বোনাস দেওয়া হয়েছে" : "ফেক চিহ্নিত করা হয়েছে"); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(null); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">রেফার ফেক-চেক</h1>
      <p className="muted mt-1 text-sm">একই ডিভাইস/নেটওয়ার্ক থেকে বানানো অ্যাকাউন্ট, একসাথে অনেক রেফার — এসব সিগন্যাল দেখে সত্যি না ফেক ঠিক করুন।</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {([["pending", "⏳ যাচাইয়ের অপেক্ষায়"], ["paid", "বোনাস দেওয়া"], ["fake", "ফেক"], ["", "সব"]] as const).map(([k, l]) => <button key={k} onClick={() => setStatus(k)} className={`chip ${status === k ? "chip-on" : ""}`}>{l}</button>)}
        <span className="muted self-center text-xs">{bn(list.length)}টি</span>
      </div>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      <div className="card table-wrap mt-3 p-2">
        <table className="tbl"><thead><tr><th>তারিখ</th><th>রেফারকারী</th><th>নতুন সদস্য</th><th>ফেক-চেক</th><th>অবস্থা</th><th /></tr></thead><tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fdate(r.created_at)}</td>
              <td>{r.referrer ? <><span className="badge b-violet">{r.referrer.id}</span><div className="text-xs">{r.referrer.name}</div><div className="muted text-xs">{r.referrer.phone}</div></> : "—"}</td>
              <td>{r.referred ? <>
                <span className="badge b-violet">{r.referred.id}</span> {r.referred.is_blocked && <span className="badge b-red">ব্লক</span>}
                <div className="text-xs">{r.referred.name}</div><div className="muted text-xs">{r.referred.phone}</div>
                {(r.referred.device_accounts ?? 1) > 1 && <div className="badge b-red mt-1">⚠️ এই ডিভাইসে {r.referred.device_accounts}টি অ্যাকাউন্ট</div>}
                <div className="muted text-xs">অর্ডার {r.referred.orders} · পণ্য {r.referred.products}{!r.referred.orders && !r.referred.products ? " (এখনও কিছু করেনি)" : ""}</div>
              </> : "—"}</td>
              <td className="max-w-56">
                <span className={`badge ${RISK[r.risk]?.cls}`}>{RISK[r.risk]?.label}</span>
                {r.signal_labels.length ? <ul className="mt-1 list-disc pl-4 text-xs text-[var(--red)]">{r.signal_labels.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted mt-1 text-xs">কোনো সন্দেহ নেই</p>}
              </td>
              <td><span className={`badge ${REFERRAL_STATUS[r.status]?.cls}`}>{REFERRAL_STATUS[r.status]?.label}</span>{r.admin_note && <div className="muted mt-1 text-xs">{r.admin_note}</div>}</td>
              <td className="whitespace-nowrap">
                {r.status === "pending" && (
                  <div className="flex flex-col gap-1">
                    <button disabled={busy === r.id} className="btn btn-gold btn-sm" onClick={() => review(r, "paid")}>✓ সত্যি — {tk(r.bonus)} দিন</button>
                    <div className="flex gap-1">
                      <button disabled={busy === r.id} className="btn btn-danger btn-sm" onClick={() => review(r, "fake")}>✕ ফেক</button>
                      <button disabled={busy === r.id} className="btn btn-danger btn-sm" onClick={() => review(r, "fake", true)} title="ফেক + নতুন অ্যাকাউন্ট ব্লক">✕ ফেক + ব্লক</button>
                    </div>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody></table>
        {!list.length && <p className="muted p-4 text-sm">এই তালিকায় কিছু নেই ✓</p>}
      </div>
    </div>
  );
}
