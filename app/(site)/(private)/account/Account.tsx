"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import "@/components/mobile-app.css";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api, del, post } from "@/lib/client";
import { fdate, ORDER_STATUS, tk, type Order } from "@/lib/format";
import WithdrawTab, { type Earn } from "./WithdrawTab";
import MyProducts from "./MyProducts";
import StoreTab from "./StoreTab";
import MessagesTab from "./MessagesTab";
import SettingsTab from "./SettingsTab";
import ReferTab from "./ReferTab";
import GameTab from "./GameTab";
import { gtk, loadGame } from "@/lib/game";
import { copyText, SHARE_PROFIT } from "@/components/ShareBox";
import { toast } from "@/lib/toast";


const TABS = [["overview", "ওভারভিউ"], ["products", "আমার পণ্য"], ["store", "🏪 আমার স্টোর"], ["messages", "🔔 মেসেজ"], ["settings", "⚙️ সেটিংস"], ["refer", "🎁 রেফার"], ["game", "🎮 গেম ওয়ালেট"], ["withdraw", "টাকা তুলুন"], ["orders", "আমার অর্ডার"]] as const;

export default function Account() {
  const { user, loading, logout, refresh } = useAuth();
  const sp = useSearchParams();
  const [tab, setTab] = useState<string>(sp.get("tab") ?? "overview");
  const [orders, setOrders] = useState<Order[]>([]);
  const [earn, setEarn] = useState<Earn | null>(null);
  const [gameBal, setGameBal] = useState<number | null>(null);

  useEffect(() => { setTab(sp.get("tab") ?? "overview"); }, [sp]);

  const load = useCallback(async () => {
    try {
      const [o, e] = await Promise.all([api("/my/orders", { silent: true }), api("/my/earnings", { silent: true })]);
      setOrders(o.orders); setEarn(e);
      try { setGameBal((await loadGame()).balance); } catch { /* গেম ওয়ালেট না থাকলে লুকানো */ }
    } catch { /* লগইন না থাকলে নিচে দেখানো হবে */ }
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const [orderBusy, setOrderBusy] = useState("");
  const cancelOrder = async (o: Order) => {
    if (!confirm(`অর্ডার ${o.order_no} বাতিল করবেন?`)) return;
    setOrderBusy(o.order_no);
    try { await post(`/my/orders/${o.order_no}/cancel`); toast.success("অর্ডার বাতিল হয়েছে"); await load(); }
    catch { /* এরর মেসেজ client নিজেই দেখায় */ } finally { setOrderBusy(""); }
  };
  const removeOrder = async (o: Order) => {
    if (!confirm(`অর্ডার ${o.order_no} আপনার তালিকা থেকে সরাবেন?`)) return;
    setOrderBusy(o.order_no);
    try { await del(`/my/orders/${o.order_no}`); setOrders((p) => p.filter((x) => x.id !== o.id)); toast.success("তালিকা থেকে সরানো হয়েছে"); }
    catch { /* এরর মেসেজ client নিজেই দেখায় */ } finally { setOrderBusy(""); }
  };

  if (loading) return <p className="muted">লোড হচ্ছে…</p>;
  if (!user) return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <p className="muted">অ্যাকাউন্ট দেখতে লগইন করুন</p>
      <div className="mt-4 flex justify-center gap-3"><Link className="btn" href="/login?next=/account">লগইন</Link><Link className="btn btn-gold" href="/register">রেজিস্ট্রেশন</Link></div>
    </div>
  );

  return (
    <div>
      <div className="app-hero">
        <div className="flex items-center gap-4">
          <Avatar src={user.avatar} name={user.name} size={68} />
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl font-extrabold"><span className="truncate">{user.name}</span>{user.is_verified && <VerifiedBadge className="!h-5 !w-5 !text-xs" />}</h1>
            <p className="muted mt-0.5 truncate text-sm">আইডি: <span className="badge b-violet">{user.id}</span> · {user.phone || user.email}</p>
          </div>
        </div>
        <div className="app-wallet">
          <div className="min-w-0">
            <p className="muted text-xs">ওয়ালেট ব্যালেন্স (তোলার যোগ্য)</p>
            <p className="gold-text text-3xl font-extrabold leading-tight">{tk(earn?.balance ?? user.balance)}</p>
            {!!earn?.pending && <p className="text-xs text-[var(--green)]">+ {tk(earn.pending)} ক্যাশব্যাক অপেক্ষমাণ</p>}
            {gameBal !== null && <button type="button" onClick={() => setTab("game")} className="mt-1 block text-xs text-[var(--green)] underline">🎮 গেমের টাকা (আলাদা): {gtk(gameBal)}</button>}
          </div>
          <button className="btn btn-gold btn-sm press shrink-0" onClick={() => setTab("withdraw")}>💸 টাকা তুলুন</button>
        </div>
      </div>

      <div className="app-tabs no-scrollbar mt-4">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`btn btn-sm press ${tab === k ? "btn-gold" : "btn-ghost"}`}>{l}</button>)}
        <button onClick={async () => { await logout(); }} className="btn btn-danger btn-sm press">লগআউট</button>
      </div>

      <div className="mt-3">
        {tab === "overview" && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <Stat t="আমার অর্ডার" v={orders.length} />
            <Stat t="সম্পন্ন অর্ডার" v={orders.filter((o) => o.status === "completed").length} />
            <Stat t="মোট ক্যাশব্যাক পেয়েছেন" v={Math.round((earn?.transactions ?? []).filter((t) => t.amount > 0 && t.note.includes("ক্যাশব্যাক")).reduce((a, t) => a + t.amount, 0))} />
            <div className="card p-4 sm:p-5 col-span-3">
              <h2 className="font-bold">🔗 আমার রেফার লিংক</h2>
              <p className="muted mt-1 text-xs">এই লিংক বা যেকোনো পণ্যের শেয়ার লিংক থেকে কেউ কিনলে প্রতি পিসে আপনি {tk(SHARE_PROFIT)} প্রফিট পাবেন (অর্ডার সম্পন্ন হলে)।</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input readOnly className="input min-w-0 flex-1 text-xs" value={typeof window !== "undefined" ? `${window.location.origin}/?ref=${user.id}` : ""} onFocus={(e) => e.currentTarget.select()} />
                <button className="btn btn-sm" onClick={async () => (await copyText(`${window.location.origin}/?ref=${user.id}`)) ? toast.success("লিংক কপি হয়েছে") : toast.error("কপি করা যায়নি")}>📋 কপি</button>
              </div>
            </div>
            <div className="card p-4 sm:p-5 col-span-3">
              <h2 className="font-bold">ওয়ালেট লেনদেন</h2>
              <p className="muted mt-1 text-xs">পণ্য কেনার পর অর্ডার &quot;সম্পন্ন&quot; হলে প্রতি পিসের ক্যাশব্যাক এখানে যোগ হয়।</p>
              <div className="table-wrap mt-3">
                {earn?.transactions.length ? (
                  <table className="tbl"><thead><tr><th>তারিখ</th><th>বিবরণ</th><th>পরিমাণ</th></tr></thead><tbody>
                    {earn.transactions.map((t) => (
                      <tr key={t.id}><td className="whitespace-nowrap">{fdate(t.created_at)}</td><td>{t.note}</td>
                        <td className={`font-bold ${t.amount >= 0 ? "text-[var(--green)]" : "text-[var(--red)]"}`}>{t.amount >= 0 ? "+" : "−"}{tk(Math.abs(t.amount))}</td></tr>
                    ))}
                  </tbody></table>
                ) : <p className="muted text-sm">এখনও কোনো লেনদেন নেই। পণ্য কিনুন, ক্যাশব্যাক পান!</p>}
              </div>
            </div>
          </div>
        )}

        {tab === "products" && <MyProducts />}
        {tab === "store" && <StoreTab />}
        {tab === "messages" && <MessagesTab />}
        {tab === "settings" && <SettingsTab />}
        {tab === "refer" && <ReferTab />}
        {tab === "game" && <GameTab onDone={() => { load(); refresh(); }} />}
        {tab === "withdraw" && <WithdrawTab earn={earn} onDone={() => { load(); refresh(); }} />}
        {tab === "orders" && (
          <div className="space-y-3">
            {orders.length ? orders.map((o) => {
              const cb = o.items.reduce((a, i) => a + (i.reward ?? 0) * i.qty, 0);
              return (
                <div key={o.id} className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><b>{o.order_no}</b> <span className="muted text-xs">· {fdate(o.created_at)}</span></div>
                    <span className={`badge ${ORDER_STATUS[o.status]?.cls}`}>{ORDER_STATUS[o.status]?.label}</span>
                  </div>
                  <ul className="muted mt-2 text-sm">{o.items.map((i, k) => <li key={k}>{i.name} × {i.qty} — {tk(i.price * i.qty)}</li>)}</ul>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
                    <span>মোট: <b className="gold-text">{tk(o.total)}</b> <span className="muted text-xs">(ডেলিভারি {tk(o.shipping)} সহ)</span></span>
                    {cb > 0 && <span className={o.status === "completed" ? "text-[var(--green)]" : "muted"}>💰 ক্যাশব্যাক {tk(cb)} {o.status === "completed" ? "(জমা হয়েছে)" : o.status === "cancelled" ? "(বাতিল)" : "(সম্পন্ন হলে পাবেন)"}</span>}
                  </p>
                  {(o.status === "confirmed" || o.status === "shipped") && (
                    <div className="mt-3 flex justify-end"><Link href={`/track/${o.order_no}`} className="btn btn-gold !py-1.5">📍 লাইভ ট্র্যাক করুন</Link></div>
                  )}
                  {(o.status === "pending" || o.status === "cancelled" || o.status === "completed") && (
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      {o.status === "pending" && <button type="button" className="btn btn-ghost !py-1.5 text-[var(--red)]" disabled={orderBusy === o.order_no} onClick={() => cancelOrder(o)}>{orderBusy === o.order_no ? "…" : "✕ অর্ডার বাতিল করুন"}</button>}
                      {(o.status === "cancelled" || o.status === "completed") && <button type="button" className="btn btn-ghost !py-1.5" disabled={orderBusy === o.order_no} onClick={() => removeOrder(o)}>{orderBusy === o.order_no ? "…" : "🗑 তালিকা থেকে সরান"}</button>}
                    </div>
                  )}
                </div>
              );
            }) : <div className="card p-8 text-center"><p className="text-3xl">📦</p><p className="muted mt-2">আপনি এখনও কোনো অর্ডার করেননি।</p><Link href="/products" className="btn btn-gold mt-4">পণ্য দেখুন</Link></div>}
          </div>
        )}
      </div>
    </div>
  );
}

const Stat = ({ t, v }: { t: string; v: number }) => (
  <div className="card p-3 sm:p-5" style={{ borderRadius: 18 }}><p className="muted text-[11px] leading-tight sm:text-xs">{t}</p><p className="mt-1 text-xl font-extrabold sm:text-3xl">{v.toLocaleString("bn-BD")}</p></div>
);
