export const TABS = [
  ["overview", "overview", "ড্যাশবোর্ড"], ["home", "overview", "হোম পেজ"], ["sliders", "overview", "হোম স্লাইডার"], ["orders", "orders", "অর্ডার"], ["landings", "orders", "ল্যান্ডিং রিকোয়েস্ট"], ["products", "products", "পণ্য"], ["categories", "categories", "ক্যাটাগরি"], ["brands", "categories", "ব্র্যান্ড"], ["markets", "markets", "3D মার্কেট"],
  ["accounts", "referrals", "অ্যাকাউন্ট"], ["verify", "users", "ভেরিফাই"], ["users", "users", "ব্যবহারকারী"], ["referrals", "referrals", "রেফার"], ["devices", "devices", "ডিভাইস যাচাই"], ["messages", "messages", "মেসেজ ও অফার"], ["comments", "comments", "কমেন্ট"], ["news", "comments", "মাইনিউজ"], ["stats", "statistics", "পরিসংখ্যান"], ["transactions", "transactions", "লেনদেন"],
  ["withdrawals", "withdrawals", "উইথড্র"], ["contact", "messages", "যোগাযোগ"], ["import", "import", "ইমপোর্ট"],
] as const;
export type Tab = (typeof TABS)[number][0];
