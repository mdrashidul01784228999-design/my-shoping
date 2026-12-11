"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

export type Stats = {
  sales: { date: string; orders: number; revenue: number }[]; // গত ৩০ দিন
  month: { revenue: number; last_revenue: number; orders: number; completed: number; new_users: number; goal: number; by_status: Record<string, number> };
  recent_customers: string[]; order_status: Record<string, number>; top_products: { name: string; qty: number; amount: number }[];
  online: number; online_pages: { path: string; n: number }[];
  views: { today: number; yesterday: number; last7: number; last30: number; total: number };
  visitors_today: number;
  unique_visitors: { today: number; last7: number; last30: number; total: number };
  user_visitors: { online: number; today: number; last7: number; last30: number; total: number; guests_today: number };
  series: { date: string; views: number; visitors: number; users?: number }[];
  top_pages: { path: string; n: number }[];
  top_referrers: { referrer: string; n: number }[];
  recent: { path: string; created_at: string }[];
  counts: { shops: number; products: number };
  business: { share_paid: number; orders: number; pending_orders: number; revenue: number; reward_paid: number; users: number; pending_products: number; pending_withdrawals: number; pending_withdraw_amount: number; pending_referrals: number; withdrawn: number };
};

const num = (v: unknown) => Number(v) || 0;

/** API পুরনো/আংশিক হলেও (নতুন ফিল্ড না থাকলে) ড্যাশবোর্ড যেন না ভাঙে — সব ফিল্ডে ডিফল্ট বসায় */
export function normalize(r: any): Stats {
  const v = r?.views ?? {}, b = r?.business ?? {}, m = r?.month ?? {};
  return {
    ...r,
    online: num(r?.online), online_pages: r?.online_pages ?? [],
    views: { today: num(v.today), yesterday: num(v.yesterday), last7: num(v.last7), last30: num(v.last30), total: num(v.total) },
    visitors_today: num(r?.visitors_today),
    unique_visitors: { today: num(r?.unique_visitors?.today), last7: num(r?.unique_visitors?.last7), last30: num(r?.unique_visitors?.last30), total: num(r?.unique_visitors?.total) },
    user_visitors: { online: num(r?.user_visitors?.online), today: num(r?.user_visitors?.today), last7: num(r?.user_visitors?.last7), last30: num(r?.user_visitors?.last30), total: num(r?.user_visitors?.total), guests_today: num(r?.user_visitors?.guests_today) }, series: r?.series ?? [], top_pages: r?.top_pages ?? [], top_referrers: r?.top_referrers ?? [], recent: r?.recent ?? [],
    counts: { shops: num(r?.counts?.shops), products: num(r?.counts?.products) },
    sales: r?.sales ?? [], order_status: r?.order_status ?? {}, top_products: r?.top_products ?? [], recent_customers: r?.recent_customers ?? [],
    month: { revenue: num(m.revenue), last_revenue: num(m.last_revenue), orders: num(m.orders), completed: num(m.completed), new_users: num(m.new_users), goal: num(m.goal) || 50000, by_status: m.by_status ?? {} },
    business: {
      orders: num(b.orders), pending_orders: num(b.pending_orders), revenue: num(b.revenue), reward_paid: num(b.reward_paid), share_paid: num(b.share_paid), users: num(b.users),
      pending_products: num(b.pending_products), pending_withdrawals: num(b.pending_withdrawals), pending_withdraw_amount: num(b.pending_withdraw_amount), pending_referrals: num(b.pending_referrals), withdrawn: num(b.withdrawn),
    },
  };
}

/** অ্যাডমিন প্যানেলের লাইভ পরিসংখ্যান — একবারই লোড হয়, প্রতি ১৫ সেকেন্ডে আপডেট (সাইডবারের লাল সংখ্যা ও ওভারভিউ দুটোই এটা থেকে) */
export function useStats(enabled: boolean) {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  const [upd, setUpd] = useState("");

  const load = useCallback(async () => {
    try { setS(normalize(await api<any>("/admin/stats", { silent: true }))); setUpd(new Date().toLocaleTimeString("bn-BD")); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 12000); // ট্যাব লুকানো থাকলে অযথা রিকোয়েস্ট নয়
    const v = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, [enabled, load]);

  return { s, err, upd, reload: load };
}
