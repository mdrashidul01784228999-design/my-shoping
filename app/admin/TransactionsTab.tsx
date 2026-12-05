"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fdate, tk } from "@/lib/format";

type Tx = { id: number; amount: number; type: string; note: string | null; created_at: string; user: { id: string; name: string } | null };
const TYPES: [string, string][] = [["", "সব"], ["reward", "ক্যাশব্যাক"], ["share", "শেয়ার প্রফিট"], ["seller", "আপলোডার প্রফিট"], ["withdraw", "উইথড্র"], ["refund", "ফেরত"], ["store", "স্টোর মেয়াদ"]];

/** সবার ওয়ালেট লেনদেন (লাইভ, প্রতি ১৫ সেকেন্ডে) */
export default function TransactionsTab() {
  const [list, setList] = useState<Tx[]>([]);
  const [type, setType] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setList((await api(`/admin/transactions${type ? `?type=${type}` : ""}`, { silent: true })).transactions); setErr(""); } catch (e) { setErr((e as Error).message); } }, [type]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  return (
    <div>
      <h1 className="text-xl font-extrabold">ওয়ালেট লেনদেন</h1>
      <div className="mt-4 flex flex-wrap gap-2">{TYPES.map(([k, l]) => <button key={k} onClick={() => setType(k)} className={`chip ${type === k ? "chip-on" : ""}`}>{l}</button>)}</div>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}
      <div className="card table-wrap mt-4 p-2">
        <table className="tbl"><thead><tr><th>তারিখ</th><th>ইউজার</th><th>বিবরণ</th><th>পরিমাণ</th></tr></thead><tbody>
          {list.map((t) => (
            <tr key={t.id}><td className="whitespace-nowrap">{fdate(t.created_at)}</td>
              <td>{t.user ? <><span className="badge b-violet">{t.user.id}</span> <span className="text-xs">{t.user.name}</span></> : "—"}</td>
              <td className="muted">{t.note}</td>
              <td className={`font-bold ${t.amount >= 0 ? "text-[var(--green)]" : "text-[var(--red)]"}`}>{t.amount >= 0 ? "+" : "−"}{tk(Math.abs(t.amount))}</td></tr>
          ))}
        </tbody></table>
        {!list.length && <p className="muted p-4 text-sm">কোনো লেনদেন নেই।</p>}
      </div>
    </div>
  );
}
