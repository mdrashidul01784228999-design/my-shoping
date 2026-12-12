"use client";

import "./mobile-app.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import Avatar, { VerifiedBadge } from "./Avatar";
import Logo from "./Logo";
import { useAuth, useCart } from "./Providers";
import { SITE_NAME } from "@/app/seo/site";
import { tk } from "@/lib/format";
import { useUnreadTotals } from "@/lib/unreadStore";
import NotifyToggle from "./NotifyToggle";

/* ছোট আইকন (স্ট্রোক) — নিচের ট্যাব বার ও টপ বারে */
const Ic = ({ d }: { d: string[] }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d.map((x, i) => <path key={i} d={x} />)}</svg>
);
const I = {
  home: ["M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-6h-6v6H5a2 2 0 0 1-2-2z"],
  grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  cube: ["M12 2l9 5v10l-9 5-9-5V7z", "M12 12l9-5", "M12 12v10", "M12 12L3 7"],
  cart: ["M3 4h2l2.4 10.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L21 8H6.2", "M10 20.2a.6.6 0 1 0 0 .01", "M17 20.2a.6.6 0 1 0 0 .01"],
  user: ["M20 21v-1a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v1", "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"],
  bell: ["M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8", "M10.3 20a1.9 1.9 0 0 0 3.4 0"],
  chat: ["M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"],
  search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M21 21l-4.3-4.3"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  close: ["M6 6l12 12", "M18 6L6 18"],
};

/* মোবাইল/ট্যাবলেটের সাইড মেনুর লিংক (ডেস্কটপ মেনুর সব লিংক) */
const NAV = [
  { h: "/products", l: "সব পণ্য", i: "🛍️" },
  { h: "/used", l: "পুরনো", i: "♻️" },
  { h: "/digital", l: "ডিজিটাল", i: "💾" },
  { h: "/ai", l: "AI", i: "🤖" },
  { h: "/#shops", l: "দোকান", i: "🏪" },
  { h: "/mynews", l: "মাইনিউজ", i: "📰" },
  { h: "/games", l: "গেম", i: "🎮" },
  { h: "/real_shop", l: "3D মল", i: "✦" },
];

export default function Header() {
  const { user, loading, logout } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false); // সাইড মেনু (মোবাইল/ট্যাবলেট)
  const [q, setQ] = useState("");
  const router = useRouter();
  const path = usePathname() || "/";

  // 🔔 অপঠিত সংখ্যা: সাইটের মেসেজ ও অফার (unread) + চ্যাট (chat) — কেন্দ্রীয় NotifyCenter প্রতি ৮ সেকেন্ডে আপডেট করে, পুশ এলে সঙ্গে সঙ্গে
  const { site: unread, chat } = useUnreadTotals();

  // পেজ বদলালে মেনু বন্ধ
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);

  // সাইড মেনু খোলা থাকলে পেছনের পেজ স্ক্রল বন্ধ + Esc দিয়ে বন্ধ
  useEffect(() => {
    if (!menu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", k); };
  }, [menu]);

  const search = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) router.push(`/products?q=${encodeURIComponent(q.trim())}`); };
  const is = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  const me = user ? "/account" : "/login";
  const hideNav = path.startsWith("/real_shop") || path.startsWith("/admin");

  return (
    <>
      <header className="app-top sticky top-0 z-40 border-b border-white/10 bg-[#07070d]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <button type="button" onClick={() => setMenu(true)} className="app-icon-btn press shrink-0 xl:!hidden" aria-label="মেনু খুলুন" aria-expanded={menu} aria-controls="app-drawer"><Ic d={I.menu} /></button>
            <Link href="/" className="press shrink-0" title={`${SITE_NAME} হোম`} aria-label={`${SITE_NAME} হোম`}>
              <Logo size={34} textClass="max-[419px]:hidden" />
            </Link>
          </div>

          <form role="search" className="hidden min-w-[7rem] max-w-xs flex-1 md:block" onSubmit={search}>
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input !rounded-full !py-1.5 text-sm" placeholder="🔍 পণ্য খুঁজুন…" aria-label="পণ্য খুঁজুন" />
          </form>

          <nav aria-label="প্রধান মেনু" className="hidden shrink-0 items-center gap-4 whitespace-nowrap text-sm font-medium xl:flex 2xl:gap-5">
            <Link href="/products" className="muted transition hover:text-white">সব পণ্য</Link>
            <Link href="/used" className="muted transition hover:text-white">পুরনো</Link>
            <Link href="/digital" className="muted transition hover:text-white">ডিজিটাল</Link>
            <Link href="/ai" className="muted transition hover:text-white">🤖 AI</Link>
            <Link href="/#shops" className="muted transition hover:text-white">দোকান</Link>
            <Link href="/mynews" className="muted transition hover:text-white">📰 মাইনিউজ</Link>
            <Link href="/games" className="muted transition hover:text-white">🎮 গেম</Link>
            <Link href="/real_shop" className="btn btn-sm">✦ 3D মল</Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* কার্ট: ডেস্কটপে এখানে, মোবাইলে নিচের ট্যাব বারে */}
            <Link href="/cart" className="btn btn-ghost btn-sm relative !hidden md:!inline-flex" aria-label="কার্ট">
              🛒
              {count > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--gold)] px-1 text-[11px] font-bold text-black">{count}</span>}
            </Link>
            <Link href="/mynews" className="app-icon-btn press !hidden sm:!grid md:!hidden" aria-label="মাইনিউজ" title="মাইনিউজ — পোস্ট করুন, পয়েন্ট আয় করুন"><span aria-hidden className="text-base leading-none">📰</span></Link>
            {user && (
              <Link href="/mynews/chat" className="app-icon-btn press max-[359px]:!hidden" aria-label={chat ? `${chat}টি নতুন চ্যাট মেসেজ` : "চ্যাট"} title="মেসেঞ্জার — চ্যাট">
                <Ic d={I.chat} />
                {chat > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--red)] px-1 text-[11px] font-bold text-white">{chat > 9 ? "৯+" : chat.toLocaleString("bn-BD")}</span>}
              </Link>
            )}
            {user && (
              <Link href="/account?tab=messages" className="app-icon-btn press" aria-label={unread ? `${unread}টি নতুন মেসেজ` : "মেসেজ"} title="মেসেজ ও অফার">
                <Ic d={I.bell} />
                {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--red)] px-1 text-[11px] font-bold text-white">{unread > 9 ? "৯+" : unread.toLocaleString("bn-BD")}</span>}
              </Link>
            )}
            {!loading && (user ? (
              <div className="relative">
                <button onClick={() => setOpen((o) => !o)} className="press flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.07] py-1 pl-1 pr-2.5 text-sm sm:gap-2 sm:pr-3" aria-expanded={open} aria-haspopup="menu">
                  <Avatar src={user.avatar} name={user.name} size={30} />
                  <span className="hidden max-w-20 truncate font-semibold sm:inline lg:hidden 2xl:inline">{user.name}</span>{user.is_verified && <VerifiedBadge />}
                  <span className="gold-text inline-block max-w-[6.5rem] truncate align-middle text-xs font-extrabold sm:text-sm" title="ওয়ালেট ব্যালেন্স">💰 {tk(user.balance)}</span>
                </button>
                {open && (<>
                  <button aria-label="মেনু বন্ধ করুন" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
                  <div role="menu" className="card app-sheet absolute right-0 z-50 mt-2 w-64 max-w-[calc(100vw-1.5rem)] p-2 text-sm shadow-2xl" onClick={() => setOpen(false)} style={{ background: "#12121c" }}>
                    <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
                      <Avatar src={user.avatar} name={user.name} size={42} />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-bold">{user.name} {user.is_verified && <VerifiedBadge />}</p>
                        <p className="text-xs muted">ওয়ালেট: <b className="gold-text">{tk(user.balance)}</b></p>
                      </div>
                    </div>
                    <Link className="mt-1 block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/account">👤 আমার অ্যাকাউন্ট</Link>
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/account?tab=messages">🔔 মেসেজ{unread > 0 ? ` (${unread.toLocaleString("bn-BD")})` : ""}</Link>
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/mynews/chat">💬 চ্যাট{chat > 0 ? ` (${chat.toLocaleString("bn-BD")})` : ""}</Link>
                    <NotifyToggle />
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/account?tab=settings">⚙️ সেটিংস ও প্রোফাইল</Link>
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/account?tab=withdraw">💸 টাকা তুলুন</Link>
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/mynews">📰 মাইনিউজ (পোস্ট ও আয়)</Link>
                    <Link className="block rounded-lg px-3 py-2.5 hover:bg-white/5" href="/account?tab=game">🎮 গেম ওয়ালেট</Link>
                    {user.role === "admin" && <Link className="block rounded-lg px-3 py-2.5 text-[var(--gold)] hover:bg-white/5" href="/admin">🛡️ অ্যাডমিন ড্যাশবোর্ড</Link>}
                    <button className="block w-full rounded-lg px-3 py-2.5 text-left text-[var(--red)] hover:bg-white/5" onClick={() => logout()}>⎋ লগআউট</button>
                  </div>
                </>)}
              </div>
            ) : (
              <>
                <Link href="/login" className="btn btn-ghost btn-sm">লগইন</Link>
                <Link href="/register" className="btn btn-gold btn-sm !hidden sm:!inline-flex">রেজিস্ট্রেশন</Link>
              </>
            ))}
          </div>
        </div>

        {/* মোবাইলে সার্চ বার (অ্যাপের মতো টপ বারের নিচে) */}
        <form role="search" className="mx-auto max-w-7xl px-3 pb-2.5 sm:px-4 sm:pb-3 md:hidden" onSubmit={search}>
          <label className="app-search">
            <Ic d={I.search} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="পণ্য খুঁজুন…" aria-label="পণ্য খুঁজুন" enterKeyHint="search" />
          </label>
        </form>
      </header>

      {/* সাইড মেনু — মোবাইল ও ট্যাবলেটে সব লিংক এখানে (header-এর বাইরে, যেন blur-এর কারণে আটকে না যায়) */}
      {menu && (
        <div className="fixed inset-0 z-[60] xl:hidden" role="dialog" aria-modal="true" aria-label="প্রধান মেনু">
          <button type="button" aria-label="মেনু বন্ধ করুন" className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm" onClick={() => setMenu(false)} />
          <aside id="app-drawer" className="app-drawer absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-1 overflow-y-auto overscroll-contain border-r border-white/10 bg-[#0d0d16] px-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Logo size={30} />
              <button type="button" onClick={() => setMenu(false)} className="app-icon-btn press shrink-0" aria-label="বন্ধ করুন"><Ic d={I.close} /></button>
            </div>
            {NAV.map((n) => (
              <Link key={n.h} href={n.h} onClick={() => setMenu(false)} className={`app-drawer-link ${n.h !== "/#shops" && is(n.h) ? "on" : ""}`}><span aria-hidden className="w-6 text-center text-lg">{n.i}</span>{n.l}</Link>
            ))}
            <Link href="/cart" onClick={() => setMenu(false)} className="app-drawer-link"><span aria-hidden className="w-6 text-center text-lg">🛒</span>কার্ট{count > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[var(--gold)] px-1 text-[11px] font-bold text-black">{count}</span>}</Link>
            {!loading && !user && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setMenu(false)} className="btn btn-ghost btn-sm">লগইন</Link>
                <Link href="/register" onClick={() => setMenu(false)} className="btn btn-gold btn-sm">রেজিস্ট্রেশন</Link>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* মোবাইল অ্যাপের মতো নিচের ট্যাব বার */}
      {!hideNav && (
        <nav className="app-nav" aria-label="নিচের মেনু">
          <div className="app-nav-in">
            <Link href="/" className={`app-tab ${is("/") ? "on" : ""}`}><Ic d={I.home} />হোম</Link>
            <Link href="/products" className={`app-tab ${is("/products") ? "on" : ""}`}><Ic d={I.grid} />পণ্য</Link>
            <Link href="/real_shop" className="app-tab" aria-label="3D মল"><span className="app-fab"><Ic d={I.cube} /></span>3D মল</Link>
            <Link href="/cart" className={`app-tab ${is("/cart") ? "on" : ""}`}>
              <Ic d={I.cart} />কার্ট
              {count > 0 && <span className="app-badge">{count > 99 ? "৯৯+" : count.toLocaleString("bn-BD")}</span>}
            </Link>
            <Link href={me} className={`app-tab ${is("/account") || is("/login") || is("/register") ? "on" : ""}`}>
              {user?.avatar ? <Avatar src={user.avatar} name={user.name} size={24} /> : <Ic d={I.user} />}{user ? "আমি" : "লগইন"}
              {user && unread + chat > 0 && <span className="app-badge">{unread + chat > 99 ? "৯৯+" : (unread + chat).toLocaleString("bn-BD")}</span>}
            </Link>
          </div>
        </nav>
      )}
    </>
  );
}
