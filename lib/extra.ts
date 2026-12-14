import { api, del, post } from "./client";

/** নতুন ব্যাকএন্ড API-এর ফ্রন্টএন্ড হেল্পার (routes/extra.php) */

export type MiniProduct = { id: number; slug: string; name: string; price: number; old_price?: number | null; image?: string | null; images?: string | null; stock?: number };
export type AppConfig = { latest_version: string; min_version: string; force_update: boolean; update_url: string; notice: string | null; time: number };
export type CallRow = {
  id: number; kind: string; status: string; direction: "in" | "out"; missed: boolean; duration: number; at: number;
  peer: { id: string; name: string; avatar?: string | null };
};

/** GET /api/app/config — ঘোষণা / জোর করে আপডেট (লগইন লাগে না) */
export const getAppConfig = () => api<AppConfig>("/app/config", { silent: true });

/** সার্ভারে সেভ করা পছন্দের তালিকা (ডিভাইস বদলালেও থাকে) */
export const getServerWishlist = () => api<{ count: number; ids: number[]; products: MiniProduct[] }>("/my/wishlist", { silent: true });
export const toggleServerWish = (productId: number) => post<{ wished: boolean }>(`/my/wishlist/${productId}`);

/** সম্প্রতি দেখা পণ্য (সর্বোচ্চ ৩০) */
export const getRecent = () => api<{ count: number; products: MiniProduct[] }>("/my/recent", { silent: true });
export const addRecent = (productId: number) => post<{ ok: boolean }>(`/my/recent/${productId}`, undefined, { silent: true }).catch(() => null);
export const clearRecent = () => del<{ ok: boolean }>("/my/recent");

/** আমার কলের ইতিহাস (শেষ ৫০টি) */
export const getCallHistory = () => api<{ calls: CallRow[] }>("/my/call/history", { silent: true });
