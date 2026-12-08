/* My Shopings সার্ভিস ওয়ার্কার — শুধু পুশ নোটিফিকেশনের জন্য।
   কোনো ক্যাশ/অফলাইন যুক্তি নেই, তাই সাইটের আচরণ একটুও বদলায় না। */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// iPhone/iPad Safari: প্রতিটি পুশে নোটিফিকেশন দেখাতেই হয় (নইলে অনুমতি বাতিল করে দেয়)
const isApple = () => /AppleWebKit/.test(self.navigator.userAgent) && !/Chrome|Chromium|CriOS|FxiOS|Android/.test(self.navigator.userAgent);

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : "" }; }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    wins.forEach((c) => c.postMessage({ type: "push", data: d }));             // খোলা অ্যাপের কাউন্ট সঙ্গে সঙ্গে আপডেট
    if (typeof d.count === "number" && "setAppBadge" in self.navigator) {       // অ্যাপ আইকনের গায়ে সংখ্যা
      try { if (d.count > 0) await self.navigator.setAppBadge(d.count); else await self.navigator.clearAppBadge(); } catch (e) { /* ঠিক আছে */ }
    }
    const looking = wins.some((c) => c.visibilityState === "visible" && c.focused);
    if (looking && !isApple()) return;                                          // ইউজার এখন অ্যাপেই আছে — আলাদা নোটিফিকেশন দরকার নেই
    await self.registration.showNotification(d.title || "নতুন মেসেজ", {
      body: d.body || "",
      icon: d.icon || "/icon-192.png",
      badge: "/icon-192.png",
      tag: d.tag || "ms-msg",                                                   // একই tag = আগেরটা বদলে যায় (স্প্যাম হয় না)
      renotify: true,
      lang: "bn",
      vibrate: [120, 60, 120],
      timestamp: Date.now(),
      data: { url: d.url || "/account?tab=messages" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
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
