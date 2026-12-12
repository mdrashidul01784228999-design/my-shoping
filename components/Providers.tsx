"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getDeviceId, getRefer, getToken, post, saveRef, saveRefer, setToken } from "@/lib/client";
import { toast } from "@/lib/toast";
import Toaster from "./Toaster";
import type { User } from "@/lib/format";

/* ================= লগইন ================= */
type AuthCtx = {
  user: User | null; loading: boolean;
  login: (login: string, password: string) => Promise<User>;
  register: (d: { name: string; phone?: string; email?: string; password: string; refer_code?: string }) => Promise<User>;
  logout: () => Promise<void>; refresh: () => Promise<void>;
};
const Auth = createContext<AuthCtx>(null as never);
export const useAuth = () => useContext(Auth);

/* ================= কার্ট ================= */
/** একই পণ্য ভিন্ন সাইজ/রং হলে কার্টে আলাদা লাইন — তাই key = আইডি + সাইজ + রং */
export const cartKey = (id: string, size?: string, color?: string) => [id, size ?? "", color ?? ""].join("|");
export type CartItem = {
  key: string; id: string; name: string; price: number; reward?: number; image?: string | null; qty: number;
  size?: string; color?: string; type?: "physical" | "digital";
};
type CartCtx = {
  items: CartItem[]; count: number; subtotal: number; reward: number;
  hasPhysical: boolean; // false হলে (শুধু ডিজিটাল) ডেলিভারি চার্জ/ঠিকানা লাগে না
  add: (i: Omit<CartItem, "qty" | "key">, qty?: number) => void;
  setQty: (key: string, qty: number) => void; remove: (key: string) => void; clear: () => void;
};
const Cart = createContext<CartCtx>(null as never);
export const useCart = () => useContext(Cart);
const CART_KEY = "ms-cart";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try { setUser((await api<{ user: User }>("/me", { silent: true })).user); } catch { /* ইন্টারনেট সমস্যায় ব্যবহারকারী লগআউট দেখাবে না; টোকেন ভুল হলে ms-unauth ইভেন্ট নিজেই লগআউট করে */ }
    setLoading(false);
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const r = q.get("ref"); if (r) saveRef(r);          // শেয়ার লিংক (পণ্য বিক্রির প্রফিট)
    const c = q.get("refer"); if (c) saveRefer(c);       // রেফার কোড (নতুন সদস্য আনার বোনাস)
  }, []);
  useEffect(() => { refresh(); const f = () => setUser(null); window.addEventListener("ms-unauth", f); return () => window.removeEventListener("ms-unauth", f); }, [refresh]);
  // ওয়ালেট ব্যালেন্স সবসময় সতেজ: ট্যাবে ফিরলে ও প্রতি ৬০ সেকেন্ডে আপডেট
  const loggedIn = !!user;
  useEffect(() => {
    if (!loggedIn) return;
    const f = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", f); document.addEventListener("visibilitychange", f);
    const t = setInterval(f, 60000);
    return () => { window.removeEventListener("focus", f); document.removeEventListener("visibilitychange", f); clearInterval(t); };
  }, [loggedIn, refresh]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]") as Partial<CartItem>[];
      setItems(saved.filter((i) => i?.id).map((i) => ({ ...(i as CartItem), key: i.key ?? cartKey(i.id!, i.size, i.color) }))); // পুরনো কার্টেও key বসানো
    } catch { /* ignore */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { /* ignore */ } }, [items, ready]);

  const authValue = useMemo<AuthCtx>(() => ({
    user, loading, refresh,
    login: async (login, password) => { const r = await post<{ token: string; user: User }>("/login", { login, password, device_id: getDeviceId() }); setToken(r.token); setUser(r.user); toast.success(`লগইন সফল! স্বাগতম, ${r.user.name}`); return r.user; },
    register: async (d) => {
      // ফর্মে কোড না দিলে লিংক থেকে মনে রাখা (?refer=) কোড নেয়; সেটা ভুল হলে কোড ছাড়াই আবার চেষ্টা করে (রেজিস্ট্রেশন আটকাবে না)
      const auto = !d.refer_code ? getRefer() : undefined;
      const body = { ...d, refer_code: d.refer_code || auto || undefined, device_id: getDeviceId() };
      let r: { token: string; user: User };
      try { r = await post<{ token: string; user: User }>("/register", body, auto ? { silent: true } : undefined); }
      catch (e) {
        if (!auto) throw e;
        r = await post<{ token: string; user: User }>("/register", { ...body, refer_code: undefined });
      }
      setToken(r.token); setUser(r.user);
      try { localStorage.removeItem("ms-refer"); } catch { /* ignore */ }
      toast.success(`অ্যাকাউন্ট খোলা হয়েছে 🎉 স্বাগতম, ${r.user.name}`); return r.user;
    },
    logout: async () => { try { await post("/logout", undefined, { silent: true }); } catch { /* ignore */ } setToken(null); setUser(null); toast.info("লগআউট হয়েছে"); },
  }), [user, loading, refresh]);

  const cartValue = useMemo<CartCtx>(() => ({
    items,
    count: items.reduce((a, i) => a + i.qty, 0),
    subtotal: items.reduce((a, i) => a + i.qty * i.price, 0),
    reward: items.reduce((a, i) => a + i.qty * (i.reward ?? 0), 0),
    hasPhysical: items.some((i) => i.type !== "digital"),
    add: (i, qty = 1) => {
      const key = cartKey(i.id, i.size, i.color);
      setItems((p) => p.some((x) => x.key === key) ? p.map((x) => x.key === key ? { ...x, qty: Math.min(20, x.qty + qty) } : x) : [...p, { ...i, key, qty }]);
    },
    setQty: (key, qty) => setItems((p) => p.map((x) => x.key === key ? { ...x, qty: Math.max(1, Math.min(20, qty)) } : x)),
    remove: (key) => setItems((p) => p.filter((x) => x.key !== key)),
    clear: () => setItems([]),
  }), [items]);

  return <Auth.Provider value={authValue}><Cart.Provider value={cartValue}>{children}<Toaster /></Cart.Provider></Auth.Provider>;
}
