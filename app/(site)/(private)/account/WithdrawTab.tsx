"use client";

import { useCallback, useEffect, useState } from "react";
import { api, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { fdate, METHODS, tk, WITHDRAW_STATUS, type Withdrawal } from "@/lib/format";

export type Earn = { balance: number; pending: number; min_withdraw: number; transactions: { id: number; amount: number; note: string; created_at: string }[] };

export default function WithdrawTab({ earn, onDone }: { earn: Earn | null; onDone: () => void }) {
  const [list, setList] = useState<Withdrawal[]>([]);
  const [f, setF] = useState({ amount: "", method: "bkash", account: "" });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { api("/my/withdrawals", { silent: true }).then((r) => setList(r.withdrawals)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);

  const balance = earn?.balance ?? 0;
  const min = earn?.min_withdraw ?? 100;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setOk("");
    const amount = Number(f.amount);
    if (amount < min) return setErr(`সর্বনিম্ন ${tk(min)} তুলতে পারবেন`);
    if (amount > balance) return setErr("ওয়ালেটে এত টাকা নেই");
    if (!confirm(`${tk(amount)} — ${METHODS[f.method]} ${f.account} নম্বরে তোলার অনুরোধ পাঠাবেন?`)) return;
    setBusy(true);
    try {
      await post("/withdrawals", { ...f, amount });
      setOk("✅ অনুরোধ জমা হয়েছে। অ্যাডমিন টাকা পাঠালে স্ট্যাটাস \"পরিশোধিত\" হবে।");
      setF({ ...f, amount: "" }); load(); onDone(); toast.success("উইথড্র অনুরোধ জমা হয়েছে");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form onSubmit={submit} className="card p-4 sm:p-6">
        <h2 className="text-lg font-bold">টাকা <span className="gold-text">তুলুন</span></h2>
        <p className="muted mt-1 text-sm">তোলার যোগ্য ব্যালেন্স: <b className="gold-text text-base">{tk(balance)}</b> · সর্বনিম্ন {tk(min)}</p>

        <label className="label mt-5">কোথায় নেবেন</label>
        <div className="flex gap-2">
          {Object.entries(METHODS).map(([k, l]) => (
            <button type="button" key={k} onClick={() => setF({ ...f, method: k })} className={`btn btn-sm flex-1 ${f.method === k ? "btn-gold" : "btn-ghost"}`}>{l}</button>
          ))}
        </div>
        <label className="label mt-4">{METHODS[f.method]} নম্বর</label>
        <input className="input" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} placeholder="01712345678" inputMode="tel" required />
        <label className="label mt-4">কত টাকা</label>
        <div className="flex gap-2">
          <input className="input" type="number" min={min} max={balance} step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, amount: String(balance) })}>সব</button>
        </div>
        {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]">{err}</p>}
        {ok && <p className="mt-3 rounded-lg border border-green-400/30 bg-green-400/10 p-2 text-sm text-[var(--green)]">{ok}</p>}
        <button className="btn btn-gold mt-5 w-full" disabled={busy || balance < min}>{busy ? "জমা হচ্ছে…" : balance < min ? `ব্যালেন্স ${tk(min)} এর কম` : "উইথড্র অনুরোধ পাঠান"}</button>
        <p className="muted mt-3 text-xs leading-5">অনুরোধ পাঠানোর সাথে সাথে টাকা ওয়ালেট থেকে কেটে নেওয়া হয়। অ্যাডমিন যাচাই করে আপনার নম্বরে পাঠিয়ে দেবেন। বাতিল হলে টাকা ওয়ালেটে ফেরত আসবে। নম্বর ভুল দিলে টাকা হারিয়ে যেতে পারে — ভালো করে দেখে নিন।</p>
      </form>

      <div className="card p-4 sm:p-6">
        <h2 className="font-bold">উইথড্রের ইতিহাস</h2>
        <div className="mt-3 space-y-2">
          {list.length ? list.map((w) => (
            <div key={w.id} className="glass rounded-xl p-3 text-sm">
              <div className="flex items-center justify-between"><b className="gold-text">{tk(w.amount)}</b><span className={`badge ${WITHDRAW_STATUS[w.status]?.cls}`}>{WITHDRAW_STATUS[w.status]?.label}</span></div>
              <p className="muted mt-1 text-xs">{METHODS[w.method]} · {w.account} · {fdate(w.created_at)}</p>
              {w.admin_note && <p className="mt-1 text-xs">নোট: {w.admin_note}</p>}
            </div>
          )) : <p className="muted text-sm">এখনও কোনো উইথড্র করেননি।</p>}
        </div>
      </div>
    </div>
  );
}
