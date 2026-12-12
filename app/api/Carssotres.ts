"use client";

import { useSyncExternalStore } from "react";

/** ছোট কার্ট স্টোর (zustand ছাড়াই) — localStorage-এ সেভ হয় */
export type CartItem = { id: number | string; qty: number; pricee?: number; [k: string]: any };

const KEY = "ms-cart";
let cart: CartItem[] = [];
let loaded = false;
const subs = new Set<() => void>();

const load = () => {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { cart = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { cart = []; }
};
const commit = (next: CartItem[]) => {
  cart = next;
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* ignore */ }
  subs.forEach((f) => f());
};

const actions = {
  addToCart: (p: any) => {
    const ex = cart.find((i) => i.id === p.id);
    commit(ex ? cart.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i)) : [...cart, { ...p, qty: 1 }]);
  },
  removeFromCart: (id: CartItem["id"]) => commit(cart.filter((i) => i.id !== id)),
  updateQty: (id: CartItem["id"], qty: number) =>
    commit(qty <= 0 ? cart.filter((i) => i.id !== id) : cart.map((i) => (i.id === id ? { ...i, qty } : i))),
  clearCart: () => commit([]),
};

const subscribe = (f: () => void) => { load(); subs.add(f); return () => { subs.delete(f); }; };
const snap = () => { load(); return cart; };
const server: CartItem[] = [];

export function useCartStore() {
  const c = useSyncExternalStore(subscribe, snap, () => server);
  return { cart: c, ...actions };
}
