/* My Shopings সার্ভিস ওয়ার্কার — পুশ নোটিফিকেশন (SMS-স্টাইল, বড় ও সুন্দর)।
   কোনো ক্যাশ/অফলাইন যুক্তি নেই, তাই সাইটের আচরণ একটুও বদলায় না।
   সব আধুনিক ব্রাউজারে চলে: Chrome, Edge, Firefox, Safari (iOS 16.4+ হোম-স্ক্রিন অ্যাপ), Samsung, Opera, Brave।
   যে ব্রাউজার যে অপশন (বাটন/বড় ছবি) জানে না, সেটা চুপচাপ বাদ দিয়ে বাকিটা দেখায়। */
const LOGO = "/notify/logo-192.png";      // রঙিন লোগো (নোটিফিকেশনের বাঁ পাশে)
const BADGE = "/notify/badge-96.png";     // সাদা একরঙা ব্যাজ (অ্যান্ড্রয়েড স্ট্যাটাস বার)
const BANNER = "/notify/banner.png";      // বড় ছবি (অফার/টেস্ট)

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// iPhone/iPad Safari: প্রতিটি পুশে নোটিফিকেশন দেখাতেই হয় (নইলে অনুমতি বাতিল করে দেয়)
const isApple = () => /AppleWebKit/.test(self.navigator.userAgent) && !/Chrome|Chromium|CriOS|FxiOS|Android/.test(self.navigator.userAgent);

/** মেসেজের ধরন অনুযায়ী সাজ: শিরোনাম, বাটন, কম্পন, বড় ছবি */
function design(d) {
  const kind = d.kind || "info";
  const url = d.url || "/account?tab=messages";
  const o = {
    body: d.body || "",
    icon: d.icon || LOGO,
    badge: BADGE,
    tag: d.tag || "ms-msg",                  // একই tag = আগেরটা বদলে যায় (স্প্যাম হয় না)
    renotify: true,
    lang: "bn",
    dir: "auto",
    silent: false,
    timestamp: d.ts || Date.now(),
    vibrate: [180, 80, 180, 80, 260],
    data: { url, kind },
  };
  let title = d.title || "নতুন মেসেজ";

  if (kind === "chat") {
    // SMS-এর মতো: প্রেরকের নাম + মেসেজ, বাটনে রিপ্লাই
    o.actions = [{ action: "reply", title: "💬 রিপ্লাই" }, { action: "close", title: "✓ ঠিক আছে" }];
    if (d.image) o.image = d.image;          // ছবি পাঠালে বড় ছবিসহ
  } else if (kind === "call") {
    // কল আসছে — ফোনের মতো লম্বা কম্পন, নিজে থেকে সরে না যাওয়া
    title = "📞 " + title;
    o.requireInteraction = true;
    o.vibrate = [400, 200, 400, 200, 400, 200, 400];
    o.actions = [{ action: "open", title: "📲 কল ধরুন" }];
    o.data.url = url + (url.includes("?") ? "&" : "?") + "call=1";
  } else if (kind === "offer") {
    title = "🎁 " + title;
    o.image = d.image || BANNER;
    o.actions = [{ action: "open", title: "👀 দেখুন" }, { action: "close", title: "পরে" }];
  } else if (kind === "warning") {
    title = "⚠️ " + title;
    o.actions = [{ action: "open", title: "দেখুন" }];
  } else if (kind === "test") {
    o.image = BANNER;
    o.vibrate = [120, 60, 120];
  } else {
    o.actions = [{ action: "open", title: "দেখুন" }];
  }
  // এই ব্রাউজার যতগুলো বাটন দেখাতে পারে ততগুলোই (বেশি দিলে কিছু ব্রাউজারে এরর)
  const max = typeof Notification !== "undefined" && Notification.maxActions ? Notification.maxActions : 0;
  if (o.actions) o.actions = max ? o.actions.slice(0, max) : undefined;
  if (!o.actions) delete o.actions;
  return { title, options: o };
}

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : "" }; }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    wins.forEach((c) => c.postMessage({ type: "push", data: d }));             // খোলা অ্যাপে বড় ব্যানার + কাউন্ট সঙ্গে সঙ্গে আপডেট
    if (typeof d.count === "number" && "setAppBadge" in self.navigator) {       // অ্যাপ আইকনের গায়ে সংখ্যা
      try { if (d.count > 0) await self.navigator.setAppBadge(d.count); else await self.navigator.clearAppBadge(); } catch (e) { /* ঠিক আছে */ }
    }
    const looking = wins.some((c) => c.visibilityState === "visible" && c.focused);
    if (looking && !isApple()) return;                                  // অ্যাপেই আছে — ভেতরের বড় ব্যানার/কল-স্ক্রিন দেখাবে
    const { title, options } = design(d);
    try {
      await self.registration.showNotification(title, options);
    } catch (e) {
      // কোনো অপশন (যেমন বড় ছবি) এই ব্রাউজারে সমস্যা করলে সাদামাটা করে হলেও দেখাই
      await self.registration.showNotification(title, { body: options.body, icon: options.icon, tag: options.tag, data: options.data });
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  const n = event.notification;
  n.close();
  if (event.action === "close") return;
  const data = n.data || {};
  let path = data.url || "/";
  if (event.action === "reply") path += (path.includes("?") ? "&" : "?") + "reply=1";
  const url = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of wins) {
      if (new URL(c.url).origin !== self.location.origin) continue;
      try { await c.focus(); if ("navigate" in c) await c.navigate(url); else c.postMessage({ type: "nav", url }); return; } catch (e) { /* পরেরটা চেষ্টা */ }
    }
    await self.clients.openWindow(url);
  })());
});

// ব্রাউজার ডিভাইস-টোকেন বদলালে খোলা পেজকে জানাই — সে নতুন করে নিবন্ধন করে নেবে
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    wins.forEach((c) => c.postMessage({ type: "resub" }));
  })());
});
