import type { ReactNode } from "react";

/**
 * হোমের লাইন-আইকন (নেভি রঙ, currentColor) — ক্যাটাগরির নাম/স্লাগ দেখে আইকন বসে; না মিললে অ্যাডমিনের দেওয়া ইমোজি।
 * ফিচার-বারের রঙিন আইকনও এখানে (Fast Delivery, Secure Payment, Easy Return, 24/7 Support)।
 */
type P = string[];
const SET: Record<string, P> = {
  phone: ["M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z", "M11 18h2"],
  laptop: ["M5 5h14a1 1 0 0 1 1 1v9H4V6a1 1 0 0 1 1-1z", "M2 19h20"],
  shirt: ["M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"],
  shoe: ["M2 17v-3c3 0 5-1 6-4l3 2.5c1.5 1 3 1.5 5 2 2 .5 4 1.5 4 4.5v2H2z", "M2 19h20"],
  home: ["M3 11l9-8 9 8", "M5 10v10h5v-6h4v6h5V10"],
  beauty: ["M9 21v-7h6v7z", "M10 14V8l4-4v10"],
  gift: ["M20 12v9H4v-9", "M2 7h20v5H2z", "M12 22V7", "M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z", "M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"],
  game: ["M6 8h12a4 4 0 0 1 4 4v3a3 3 0 0 1-5.2 2L15 15H9l-1.8 2A3 3 0 0 1 2 15v-3a4 4 0 0 1 4-4z", "M8 10v4", "M6 12h4", "M16 11h.01", "M18 13h.01"],
  watch: ["M8 6l1-3h6l1 3", "M8 18l1 3h6l1-3", "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z", "M12 10v2l1.5 1.5"],
  book: ["M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z", "M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"],
  basket: ["M3 9h18l-2 11H5z", "M8 9l3-5", "M16 9l-3-5"],
  ball: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M3 12h18", "M12 3c3 3 3 15 0 18", "M12 3c-3 3-3 15 0 18"],
  car: ["M3 14l2-6a2 2 0 0 1 2-1.5h10a2 2 0 0 1 2 1.5l2 6", "M3 14h18v4H3z", "M7 18v2", "M17 18v2"],
  baby: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M9 10h.01", "M15 10h.01", "M9 15c1 1 5 1 6 0", "M12 4c1 1 3 1 3 2"],
  code: ["M8 8l-5 4 5 4", "M16 8l5 4-5 4", "M14 5l-4 14"],
  tools: ["M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"],
  briefcase: ["M4 8h16v11H4z", "M9 8V5h6v3", "M4 13h16"],
  paw: ["M12 13c-3 0-5 2-5 4s2 3 5 3 5-1 5-3-2-4-5-4z", "M6 11h.01", "M10 7h.01", "M14 7h.01", "M18 11h.01"],
  tag: ["M3 12V4h8l10 10-8 8z", "M7.5 8.5h.01"],
};

/** (কীওয়ার্ড → আইকন) — স্লাগ + নামের ছোট হাতের লেখায় খোঁজে; বাংলা ও ইংরেজি দুটোই */
const MAP: [RegExp, keyof typeof SET][] = [
  [/mobile|phone|smart|মোবাইল|ফোন/, "phone"],
  [/laptop|computer|\bpc\b|electronic|ল্যাপটপ|কম্পিউটার|ইলেকট্রনিক/, "laptop"],
  [/watch|ঘড়ি/, "watch"],
  [/shoe|bag|footwear|জুতা|ব্যাগ/, "shoe"],
  [/fashion|cloth|dress|wear|shirt|পোশাক|পোষাক|ফ্যাশন|জামা/, "shirt"],
  [/home|living|furniture|decor|ঘর|হোম|ডেকর|আসবাব/, "home"],
  [/beauty|care|cosmetic|makeup|সৌন্দর্য|বিউটি|কসমেটিক/, "beauty"],
  [/gift|flower|উপহার|গিফট|ফুল/, "gift"],
  [/game|toy|gaming|খেলনা|গেম/, "game"],
  [/book|stationery|বই|খাতা/, "book"],
  [/grocery|food|bazar|market|বাজার|গ্রোসারি|খাবার|মুদি/, "basket"],
  [/sport|fitness|স্পোর্টস|খেলাধুলা/, "ball"],
  [/car|auto|bike|vehicle|গাড়ি|বাইক|যানবাহন/, "car"],
  [/kid|baby|child|শিশু|বাচ্চা|বেবি/, "baby"],
  [/software|digital|app|web|সফটওয়্যার|ডিজিটাল|অ্যাপ/, "code"],
  [/tool|hardware|যন্ত্র|হার্ডওয়্যার/, "tools"],
  [/office|business|অফিস|ব্যবসা/, "briefcase"],
  [/pet|animal|পোষা/, "paw"],
];

const Svg = ({ d, size, children }: { d?: P; size: number; children?: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
    {d?.map((x, i) => <path key={i} d={x} />)}{children}
  </svg>
);

export const iconKey = (id: string, name: string): keyof typeof SET | null => {
  const t = `${id} ${name}`.toLowerCase();
  const hit = MAP.find(([re]) => re.test(t));
  return hit ? hit[1] : null;
};

/** ক্যাটাগরির আইকন: মিললে লাইন-আইকন, নইলে অ্যাডমিনের ইমোজি, তাও না থাকলে ট্যাগ আইকন */
export function CatIcon({ id, name, icon, size = 24 }: { id: string; name: string; icon?: string | null; size?: number }) {
  const k = iconKey(id, name);
  if (k) return <Svg d={SET[k]} size={size} />;
  if (icon) return <span aria-hidden style={{ fontSize: size * 0.9, lineHeight: 1 }}>{icon}</span>;
  return <Svg d={SET.tag} size={size} />;
}

/** "More Categories" এর চারকোনা গ্রিড (ভরাট) */
export const GridIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false"><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></svg>
);

/** ফিচার-বারের রঙিন আইকন */
export function FeatIcon({ k, size = 40 }: { k: "truck" | "shield" | "return" | "support"; size?: number }) {
  if (k === "shield")
    return (<svg width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false"><path d="M20 3l14 5v10c0 9-6 15-14 19C12 33 6 27 6 18V8z" fill="#22c55e" /><path d="M13 20l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>);
  if (k === "return")
    return (<svg width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" fill="none" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 20a14 14 0 0 1 24-9.8L34 14" /><path d="M34 6v8h-8" /><path d="M34 20a14 14 0 0 1-24 9.8L6 26" /><path d="M6 34v-8h8" /><path d="M20 14v7l4 2.5" strokeWidth="2.6" /></svg>);
  if (k === "support")
    return (<svg width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" fill="none" stroke="#0b2a5b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M7 24v-4a13 13 0 0 1 26 0v4" /><rect x="5" y="22" width="7" height="11" rx="3" fill="#0b2a5b" /><rect x="28" y="22" width="7" height="11" rx="3" fill="#0b2a5b" /><path d="M31 33c0 3-3 4-8 4" /></svg>);
  return (<svg width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" fill="none" stroke="#0b2a5b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h17v15H3z" fill="#0b2a5b" fillOpacity=".12" /><path d="M20 17h7l6 6v4H20z" fill="#0b2a5b" fillOpacity=".12" /><circle cx="10" cy="30" r="3.2" fill="#fff" /><circle cx="27" cy="30" r="3.2" fill="#fff" /><path d="M1 17h6M3 21h4" strokeWidth="2.4" /></svg>);
}
