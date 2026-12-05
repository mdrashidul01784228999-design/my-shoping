/** সাইট-জুড়ে SEO কনফিগ — NEXT_PUBLIC_SITE_URL অবশ্যই আপনার আসল ডোমেইন দিন (যেমন https://myshopings.com) */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "My Shopings";
export const SITE_TAGLINE = "নতুন ও পুরনো পণ্য, ডিজিটাল প্যাকেজ ও 3D ভার্চুয়াল শপিং মল";
export const SITE_DESC =
  "নতুন ও পুরনো পণ্য, AI প্যাকেজ, মোবাইল অ্যাপ, ওয়েবসাইট ও সফটওয়্যার কিনুন সেরা দামে। প্রতি কেনাকাটায় ক্যাশব্যাক, সারা বাংলাদেশে ডেলিভারি।";
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_PHONE ?? "8801XXXXXXXXX"; // WhatsApp/ফোন নম্বর (দেশ কোডসহ, + ছাড়া)
export const SHIPPING_FEE = Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 60);
export const abs = (path = "/") => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** ফেসবুক পেজ, ইউটিউব ইত্যাদির লিংক (কমা দিয়ে) — Google-কে জানায় এগুলো আপনারই। যেমন: https://facebook.com/yourpage,https://youtube.com/@you */
export const SOCIALS = (process.env.NEXT_PUBLIC_SOCIAL_LINKS ?? "").split(",").map((s) => s.trim()).filter((s) => /^https?:\/\//i.test(s));

/** প্রতিটি ক্যাটাগরির আলাদা টাইটেল/বর্ণনা (গুগলে প্রতিটি পেজ যেন আলাদা দেখায়)। না থাকলে সাধারণ টেমপ্লেট */
export const CATEGORY_COPY: Record<string, { title: string; desc: string }> = {
  "ai-packages": { title: "AI প্যাকেজ কিনুন – Gemini, Claude, ChatGPT", desc: "Gemini, Claude, ChatGPT-সহ AI টুলের প্যাকেজ সেরা দামে কিনুন। অর্ডারের পর ফোন বা WhatsApp-এ ডেলিভারি, কোনো ডেলিভারি চার্জ নেই।" },
  "mobile-apps": { title: "রেডিমেড মোবাইল অ্যাপ কিনুন", desc: "বিক্রির জন্য রেডিমেড অ্যান্ড্রয়েড/আইওএস মোবাইল অ্যাপ। ডেমো দেখে পছন্দ করুন, সোর্স কোডসহ কিনুন।" },
  websites: { title: "রেডিমেড ওয়েবসাইট কিনুন", desc: "ই-কমার্স, পোর্টফোলিও, নিউজ ও ব্যবসার রেডিমেড ওয়েবসাইট বিক্রি হয় এখানে। লাইভ ডেমো দেখে কিনুন।" },
  software: { title: "রেডিমেড সফটওয়্যার কিনুন", desc: "ব্যবসা ও অফিসের কাজের রেডিমেড সফটওয়্যার, ম্যানেজমেন্ট সিস্টেম ও টুলস সাশ্রয়ী দামে কিনুন।" },
  "digital-others": { title: "ডিজিটাল প্যাকেজ ও সাবস্ক্রিপশন", desc: "অনলাইন কোর্স, টুলস ও অন্যান্য ডিজিটাল প্যাকেজ কিনুন — অর্ডারের পর সঙ্গে সঙ্গে যোগাযোগ করে ডেলিভারি।" },
  fashion: { title: "জামা-কাপড় ও ফ্যাশন – নতুন ও পুরনো", desc: "টি-শার্ট, জ্যাকেট, জুতা, ব্যাগসহ সব ফ্যাশন পণ্য। সাইজ ও রং বেছে অর্ডার করুন, ক্যাশ অন ডেলিভারি।" },
  tech: { title: "মোবাইল ও গ্যাজেট – নতুন ও পুরনো", desc: "স্মার্টফোন, হেডফোন, স্মার্টওয়াচসহ গ্যাজেট সেরা দামে। নতুন বা পুরনো — আপনার বাজেট অনুযায়ী বেছে নিন।" },
};

/** BreadcrumbList স্ট্রাকচার্ড ডেটা — "হোম > ..." (app/shop ও about-us/contact-us/terms লেআউটে ব্যবহৃত) */
export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "হোম", item: abs("/") },
    ...items.map((it, i) => ({ "@type": "ListItem", position: i + 2, name: it.name, item: abs(it.path) })),
  ],
});
