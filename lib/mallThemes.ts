/**
 * 3D মলের ২০টি থিমের তালিকা (অ্যাডমিনে মার্কেটের থিম বাছতে)।
 * ⚠️ আইডিগুলো app/real_shop/page.tsx এর THEMES এবং ব্যাকএন্ডের Market::THEMES এর সাথে হুবহু মিলিয়ে রাখুন।
 */
export const MALL_THEMES: [id: string, icon: string, name: string][] = [
  ["default", "🏙️", "ডিফল্ট শহর"], ["sunset", "🌅", "গোল্ডেন সানসেট"], ["neon", "🌃", "নিয়ন নাইট"], ["snow", "❄️", "তুষারের দেশ"],
  ["desert", "🏜️", "মরুভূমি"], ["sakura", "🌸", "সাকুরা"], ["forest", "🌲", "গভীর বন"], ["candy", "🍬", "ক্যান্ডি ল্যান্ড"],
  ["mars", "🔴", "মঙ্গল গ্রহ"], ["aurora", "🌌", "অরোরা"], ["ocean", "🌊", "সমুদ্র নীল"], ["autumn", "🍂", "শরৎ"],
  ["cloudy", "☁️", "মেঘলা দিন"], ["fullmoon", "🌙", "পূর্ণিমা রাত"], ["ice", "🧊", "আইস ব্লু"], ["lava", "🌋", "লাভা"],
  ["lavender", "💜", "ল্যাভেন্ডার"], ["retro", "🕹️", "রেট্রো ওয়েভ"], ["tropic", "🌴", "ট্রপিক্যাল"], ["mono", "⚫", "মনোক্রোম"],
];
export const themeLabel = (id?: string | null) => { const t = MALL_THEMES.find((x) => x[0] === id); return t ? `${t[1]} ${t[2]}` : "🏙️ ডিফল্ট শহর"; };
