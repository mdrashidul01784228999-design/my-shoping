import { useSyncExternalStore } from "react";

/**
 * না-পড়া মেসেজের একটাই কেন্দ্রীয় হিসাব (হেডার, নিচের ট্যাব, হোম ব্যানার, অ্যাপ আইকন সব এখান থেকে পড়ে)।
 * site = সাইটের "মেসেজ ও অফার" (🔔), chat = মাইনিউজ মেসেঞ্জার (💬)। আপডেট করে components/NotifyCenter.tsx।
 */
export type Unread = { site: number; chat: number };
const ZERO: Unread = { site: 0, chat: 0 };
let state: Unread = ZERO;
const subs = new Set<() => void>();

export const getUnread = () => state;
export function setUnread(p: Partial<Unread>) {
  const n = { site: p.site ?? state.site, chat: p.chat ?? state.chat };
  if (n.site === state.site && n.chat === state.chat) return;
  state = n;
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useUnreadTotals = (): Unread => useSyncExternalStore(subscribe, getUnread, () => ZERO);
