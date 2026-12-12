"use client";

import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { fdate, ORDER_STATUS, tk, type Order } from "@/lib/format";
import { ItemCell } from "./ItemCell";
import CourierBox from "./CourierBox";
import { playSuccess } from "./sound";

// বর্তমান অবস্থা অনুযায়ী পরের ধাপের বাটন
const NEXT: Record<string, [string, string][]> = {
  pending: [["confirmed", "কনফার্ম করুন"], ["cancelled", "বাতিল"]],
  confirmed: [["shipped", "শিপ করুন"], ["cancelled", "বাতিল"]],
  shipped: [["completed", "সম্পন্ন (ক্রেতার ক্যাশব্যাক যোগ হবে)"], ["cancelled", "বাতিল"]],
};

export default function OrdersTab() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try { setOrders((await api(`/admin/orders${filter ? `?status=${filter}` : ""}`, { silent: true })).orders); } catch (e) { setMsg((e as Error).message); }
  }, [filter]);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const setStatus = async (o: Order, status: string) => {
    const txt = status === "completed" ? `অর্ডার ${o.order_no} সম্পন্ন করবেন? ক্রেতার ওয়ালেটে ক্যাশব্যাক যোগ হবে এবং এটা ফেরানো যাবে না।` : status === "cancelled" ? `অর্ডার ${o.order_no} বাতিল করবেন? (স্টক ফেরত আসবে)` : "";
    if (txt && !confirm(txt)) return;
    setBusy(o.id); setMsg("");
    try { await put(`/admin/orders/${o.id}/status`, { status }); await load(); playSuccess(); toast.success(`অর্ডার ${o.order_no} → ${ORDER_STATUS[status]?.label ?? status}`); } catch (e) { setMsg("❌ " + (e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">অর্ডার ব্যবস্থাপনা</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setFilter("")} className={`btn btn-sm ${filter === "" ? "btn-gold" : "btn-ghost"}`}>সব</button>
        {Object.entries(ORDER_STATUS).map(([k, v]) => <button key={k} onClick={() => setFilter(k)} className={`btn btn-sm ${filter === k ? "btn-gold" : "btn-ghost"}`}>{v.label}</button>)}
      </div>
      {msg && <p className="mt-3 text-sm text-[var(--red)]">{msg}</p>}

      <div className="mt-4 space-y-3">
        {orders.length ? orders.map((o) => {
          const com = o.items.reduce((a, i) => a + (i.reward ?? 0) * i.qty, 0); // ক্রেতা যা পাবে
          return (
            <div key={o.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><b className="text-base">{o.order_no}</b> <span className="muted text-xs">· {fdate(o.created_at)}</span></div>
                <div className="flex items-center gap-2">
                  {o.reward_paid && <span className="badge b-green">ক্যাশব্যাক দেওয়া হয়েছে</span>}
                  <span className={`badge ${ORDER_STATUS[o.status]?.cls}`}>{ORDER_STATUS[o.status]?.label}</span>
                </div>
              </div>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div className="text-sm">
                  <p className="muted text-xs">কাস্টমার</p>
                  <p className="font-semibold">{o.name} <span className="badge b-violet">{o.customer?.id}</span></p>
                  <p>{o.phone}</p><p className="muted">{o.address}</p>{o.note && <p className="muted text-xs">নোট: {o.note}</p>}
                </div>
                <div className="table-wrap">
                  <table className="tbl"><thead><tr><th>পণ্য</th><th>পিস</th><th>মূল্য</th><th>আপলোডার</th><th>ক্রেতার ক্যাশব্যাক</th></tr></thead><tbody>
                    {o.items.map((i, k) => (
                      <tr key={k}><td className="min-w-44"><ItemCell it={i} size={44} /></td><td>{i.qty}</td><td>{tk(i.price * i.qty)}</td>
                        <td>{i.seller ? <span className="badge b-violet">{i.seller.id}</span> : <span className="muted text-xs">অ্যাডমিন</span>}</td>
                        <td className="text-[var(--green)]">{tk((i.reward ?? 0) * i.qty)}</td></tr>
                    ))}
                  </tbody></table>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                <p className="text-sm">মোট <b className="gold-text text-base">{tk(o.total)}</b> <span className="muted text-xs">(ডেলিভারি {tk(o.shipping)}) · ক্রেতা ক্যাশব্যাক পাবে {tk(com)}</span></p>
                <div className="flex flex-wrap gap-2">
                  {(NEXT[o.status] ?? []).map(([st, l]) => (
                    <button key={st} disabled={busy === o.id} onClick={() => setStatus(o, st)} className={`btn btn-sm ${st === "cancelled" ? "btn-danger" : st === "completed" ? "btn-gold" : ""}`}>{l}</button>
                  ))}
                </div>
              </div>
              {(o.status === "confirmed" || o.status === "shipped") && <CourierBox id={o.id} />}
            </div>
          );
        }) : <p className="muted">কোনো অর্ডার নেই।</p>}
      </div>
    </div>
  );
}
