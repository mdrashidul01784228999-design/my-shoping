export const bn = (n: number | string) => Number(n).toLocaleString("bn-BD");
export const tk = (n: number | string) => "৳" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const fdate = (d: string | Date) => new Date(d).toLocaleString("bn-BD", { dateStyle: "medium", timeStyle: "short" });

export const ORDER_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "অপেক্ষমাণ", cls: "b-amber" },
  confirmed: { label: "কনফার্মড", cls: "b-blue" },
  shipped: { label: "শিপড", cls: "b-violet" },
  completed: { label: "সম্পন্ন", cls: "b-green" },
  cancelled: { label: "বাতিল", cls: "b-red" },
};
export const PRODUCT_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "অনুমোদনের অপেক্ষায়", cls: "b-amber" },
  approved: { label: "লাইভ", cls: "b-green" },
  rejected: { label: "বাতিল", cls: "b-red" },
};

export type User = { id: string; name: string; phone: string | null; email: string | null; role: "user" | "admin"; balance: number; address: string | null; refer_code?: string; is_blocked?: boolean; avatar?: string | null; is_verified?: boolean; verify_requested?: boolean; profile_next_update?: string | null };
export type OrderItem = { name: string; price: number; qty: number; reward?: number; size?: string | null; color?: string | null; product_type?: string; delivery_note?: string | null; seller?: { id: string; name: string } | null; slug?: string | null; image?: string | null; link?: string | null };
export type Order = {
  id: number; order_no: string; status: string; name: string; phone: string; address: string; note: string | null;
  subtotal: number; shipping: number; total: number; created_at: string; items: OrderItem[];
  customer?: { id: string; name: string } | null; reward_paid?: boolean;
};

export const MESSAGE_TYPES: Record<string, { label: string; icon: string; cls: string }> = {
  offer: { label: "অফার", icon: "🎁", cls: "b-green" },
  warning: { label: "ওয়ার্নিং", icon: "⚠️", cls: "b-red" },
  info: { label: "তথ্য", icon: "ℹ️", cls: "b-blue" },
};
export const REFERRAL_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "যাচাইয়ের অপেক্ষায়", cls: "b-amber" },
  paid: { label: "বোনাস দেওয়া হয়েছে", cls: "b-green" },
  fake: { label: "ফেক — বাতিল", cls: "b-red" },
};
export const RISK: Record<string, { label: string; cls: string }> = {
  low: { label: "ঝুঁকি কম", cls: "b-green" }, medium: { label: "ঝুঁকি মাঝারি", cls: "b-amber" }, high: { label: "ঝুঁকি বেশি", cls: "b-red" },
};

export const WITHDRAW_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "প্রক্রিয়াধীন", cls: "b-amber" },
  paid: { label: "পরিশোধিত", cls: "b-green" },
  rejected: { label: "বাতিল (টাকা ফেরত)", cls: "b-red" },
};
export const METHODS: Record<string, string> = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket" };
export type Withdrawal = {
  id: number; amount: number; method: string; account: string; status: string; admin_note: string | null; created_at: string;
  user?: { id: string; name: string; phone: string | null } | null;
};

/** ছোট করে সংখ্যা: 6300 → 6.3k */
export const compact = (n: number) => (Math.abs(n) >= 1000 ? (n / 1000).toFixed(Math.abs(n) >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k" : String(Math.round(n)));
