"use client";

import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { fdate, METHODS, tk, WITHDRAW_STATUS, type Withdrawal } from "@/lib/format";

export default function WithdrawalsTab() {
  const [list, setList] = useState<Withdrawal[]>([]);
  const [filter, setFilter] = useState("pending");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try { setList((await api(`/admin/withdrawals${filter ? `?status=${filter}` : ""}`, { silent: true })).withdrawals); } catch (e) { setMsg((e as Error).message); }
  }, [filter]);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const act = async (w: Withdrawal, status: "paid" | "rejected") => {
    const note = status === "rejected" ? prompt("বাতিলের কারণ (ঐচ্ছিক):") ?? "" : prompt("ট্রানজেকশন আইডি / নোট (ঐচ্ছিক):") ?? "";
    const q = status === "paid"
      ? `${METHODS[w.method]} ${w.account} নম্বরে ${tk(w.amount)} পাঠানো হয়ে গেছে — "পরিশোধিত" করবেন?`
      : `${tk(w.amount)} ক্রেতার ওয়ালেটে ফেরত যাবে। বাতিল করবেন?`;
    if (!confirm(q)) return;
    setBusy(w.id); setMsg("");
    try { await put(`/admin/withdrawals/${w.id}`, { status, admin_note: note || undefined }); await load(); toast.success(status === "paid" ? "পরিশোধিত হিসেবে চিহ্নিত হয়েছে" : "অনুরোধ বাতিল — টাকা ওয়ালেটে ফেরত গেছে"); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">উইথড্র ব্যবস্থাপনা</h1>
      <p className="muted mt-1 text-sm">নিজে bKash/Nagad/Rocket-এ টাকা পাঠিয়ে তারপর &quot;পরিশোধিত&quot; চাপুন। টাকা ক্রেতার ওয়ালেট থেকে অনুরোধের সময়ই কাটা হয়ে গেছে।</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setFilter("")} className={`btn btn-sm ${filter === "" ? "btn-gold" : "btn-ghost"}`}>সব</button>
        {Object.entries(WITHDRAW_STATUS).map(([k, v]) => <button key={k} onClick={() => setFilter(k)} className={`btn btn-sm ${filter === k ? "btn-gold" : "btn-ghost"}`}>{v.label}</button>)}
      </div>
      {msg && <p className="mt-3 text-sm text-[var(--red)]">{msg}</p>}

      <div className="card table-wrap mt-4 p-2">
        <table className="tbl"><thead><tr><th>#</th><th>ব্যবহারকারী</th><th>পরিমাণ</th><th>কোথায় পাঠাবেন</th><th>সময়</th><th>অবস্থা</th><th>অ্যাকশন</th></tr></thead><tbody>
          {list.map((w) => (
            <tr key={w.id}>
              <td>{w.id}</td>
              <td>{w.user && <><span className="badge b-violet">{w.user.id}</span><div className="text-xs">{w.user.name}</div><div className="muted text-xs">{w.user.phone}</div></>}</td>
              <td className="gold-text text-base font-bold">{tk(w.amount)}</td>
              <td><b>{METHODS[w.method]}</b><div className="select-all">{w.account}</div></td>
              <td className="muted whitespace-nowrap text-xs">{fdate(w.created_at)}</td>
              <td><span className={`badge ${WITHDRAW_STATUS[w.status]?.cls}`}>{WITHDRAW_STATUS[w.status]?.label}</span>{w.admin_note && <div className="muted mt-1 text-xs">{w.admin_note}</div>}</td>
              <td className="whitespace-nowrap">
                {w.status === "pending" && <>
                  <button disabled={busy === w.id} className="btn btn-gold btn-sm mr-1" onClick={() => act(w, "paid")}>পরিশোধিত</button>
                  <button disabled={busy === w.id} className="btn btn-danger btn-sm" onClick={() => act(w, "rejected")}>বাতিল</button>
                </>}
              </td>
            </tr>
          ))}
        </tbody></table>
        {!list.length && <p className="muted p-4 text-sm">কোনো অনুরোধ নেই।</p>}
      </div>
    </div>
  );
}
