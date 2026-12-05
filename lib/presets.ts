/** আপলোড ফর্মের "পণ্যের ধরন" প্রিসেট — প্রতিটি ধরনে কোন কোন তথ্য (নাম, মডেল, RAM…) চাওয়া হবে */
export type PresetId = "mobile" | "computer" | "cosmetics" | "software" | "other";

export type Preset = {
  id: PresetId;
  icon: string;
  label: string;
  digital: boolean;            // true হলে product_type = digital (ডেলিভারি/সাইজ নেই)
  kind: string;                // 3D মলের মডেল (KINDS এর একটি)
  cats: string[];              // ক্যাটাগরির সম্ভাব্য slug (যেটা আগে মিলবে সেটাই বসবে)
  catHint: RegExp;             // সম্পাদনার সময় ক্যাটাগরির নাম/slug দেখে ধরন চেনার জন্য
  specs: { label: string; ph: string }[]; // ধাপে ধাপে পূরণের ঘর: লেবেল + উদাহরণ
  hint: string;
};

export const PRESETS: Preset[] = [
  {
    id: "mobile", icon: "📱", label: "মোবাইল / ট্যাবলেট", digital: false, kind: "phone",
    cats: ["mobile-phones", "electronics", "tech"], catHint: /mobile|phone|ফোন|মোবাইল|tablet/i,
    specs: [
      { label: "ব্র্যান্ড", ph: "Samsung" }, { label: "মডেল", ph: "Galaxy A55 5G" }, { label: "RAM", ph: "8GB" },
      { label: "স্টোরেজ (ROM)", ph: "256GB" }, { label: "ডিসপ্লে", ph: "6.6\" AMOLED 120Hz" }, { label: "ক্যামেরা", ph: "50MP + 12MP + 5MP" },
      { label: "ব্যাটারি", ph: "5000mAh" }, { label: "প্রসেসর", ph: "Exynos 1480" }, { label: "নেটওয়ার্ক", ph: "5G / 4G" }, { label: "ওয়ারেন্টি", ph: "১ বছর অফিসিয়াল" },
    ],
    hint: "আইএমইআই/বক্স/চার্জারসহ কী কী পাবেন তা বিবরণে লিখুন।",
  },
  {
    id: "computer", icon: "💻", label: "কম্পিউটার / ল্যাপটপ", digital: false, kind: "box",
    cats: ["computers", "computer", "electronics", "tech"], catHint: /computer|laptop|pc|কম্পিউটার|ল্যাপটপ/i,
    specs: [
      { label: "ব্র্যান্ড", ph: "Dell" }, { label: "মডেল", ph: "Inspiron 15 3520" }, { label: "প্রসেসর", ph: "Intel Core i5-1235U" },
      { label: "RAM", ph: "16GB DDR4" }, { label: "স্টোরেজ", ph: "512GB NVMe SSD" }, { label: "গ্রাফিক্স", ph: "Intel Iris Xe" },
      { label: "ডিসপ্লে", ph: "15.6\" FHD" }, { label: "অপারেটিং সিস্টেম", ph: "Windows 11" }, { label: "ওয়ারেন্টি", ph: "২ বছর" },
    ],
    hint: "ল্যাপটপ, ডেস্কটপ, মনিটর, প্রিন্টার, কম্পিউটারের যন্ত্রাংশ — সবই এখানে।",
  },
  {
    id: "cosmetics", icon: "💄", label: "কসমেটিক্স / বিউটি", digital: false, kind: "jar",
    cats: ["cosmetics", "beauty"], catHint: /cosmetic|beauty|কসমেটিক|বিউটি|skin|স্কিন/i,
    specs: [
      { label: "ব্র্যান্ড", ph: "L'Oréal" }, { label: "মডেল / ভ্যারিয়েন্ট", ph: "Paris Revitalift Serum" }, { label: "পরিমাণ / ওজন", ph: "30ml" },
      { label: "ত্বকের ধরন", ph: "সব ধরনের ত্বক" }, { label: "শেড / ঘ্রাণ", ph: "Nude 02" }, { label: "উৎপত্তি দেশ", ph: "ফ্রান্স" },
      { label: "উৎপাদনের তারিখ", ph: "০৬/২০২৬" }, { label: "মেয়াদ শেষ (Expiry)", ph: "০৬/২০২৮" },
    ],
    hint: "মেয়াদ শেষের তারিখ অবশ্যই দিন — ক্রেতারা এটা খোঁজে।",
  },
  {
    id: "software", icon: "🧩", label: "সফটওয়্যার / অ্যাপ / ওয়েবসাইট / AI", digital: true, kind: "box",
    cats: [], catHint: /software|app|website|ai-|digital|সফটওয়্যার|অ্যাপ|ওয়েবসাইট/i,
    specs: [
      { label: "প্ল্যাটফর্ম", ph: "Windows / Android / Web" }, { label: "ভার্সন", ph: "v2.1" }, { label: "প্রযুক্তি (Tech Stack)", ph: "Next.js + Laravel" },
      { label: "লাইসেন্স", ph: "লাইফটাইম / ১ বছর" }, { label: "ভাষা", ph: "বাংলা + English" }, { label: "সাপোর্ট / আপডেট", ph: "৬ মাস ফ্রি সাপোর্ট" },
    ],
    hint: "লাইভ প্রিভিউ লিংক দিলে ক্রেতা কেনার আগেই দেখে নিতে পারবে।",
  },
  {
    id: "other", icon: "📦", label: "অন্যান্য পণ্য", digital: false, kind: "box",
    cats: [], catHint: /^$/,
    specs: [{ label: "ব্র্যান্ড", ph: "ব্র্যান্ডের নাম" }, { label: "মডেল", ph: "মডেল / আইটেম নম্বর" }, { label: "উপাদান / ম্যাটেরিয়াল", ph: "কটন / স্টিল" }, { label: "ওয়ারেন্টি", ph: "৬ মাস" }],
    hint: "পোশাক হলে নিচে সাইজ ও রং দিন।",
  },
];

export const DIGITAL_KIND_OPTIONS: [string, string][] = [
  ["software", "💻 সফটওয়্যার"], ["mobile_app", "📲 মোবাইল অ্যাপ"], ["website", "🌐 ওয়েবসাইট"], ["ai_package", "🤖 AI প্যাকেজ"], ["other", "🎁 অন্য ডিজিটাল"],
];

export const presetOf = (id: PresetId): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[PRESETS.length - 1];

/** সম্পাদনার সময় পণ্য দেখে ধরন অনুমান */
export const guessPreset = (p: { product_type?: string; category?: { id: string; name: string } | null; specs?: { label: string }[] }): PresetId => {
  if (p.product_type === "digital") return "software";
  const hay = `${p.category?.id ?? ""} ${p.category?.name ?? ""}`;
  for (const x of PRESETS) if (x.id !== "other" && x.id !== "software" && x.catHint.test(hay)) return x.id;
  const labels = (p.specs ?? []).map((s) => s.label);
  if (labels.includes("RAM") && labels.includes("ডিসপ্লে")) return "mobile";
  if (labels.includes("প্রসেসর") && labels.includes("RAM")) return "computer";
  return "other";
};

/** "লাল, কালো / নীল" → ["লাল","কালো","নীল"] (ফাঁকা বাদ, সর্বোচ্চ ২০টি) */
export const splitList = (s: string): string[] => Array.from(new Set(s.split(/[,،/\n]+/).map((x) => x.trim()).filter(Boolean))).slice(0, 20);
