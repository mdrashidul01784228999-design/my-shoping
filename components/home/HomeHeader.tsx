"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth, useCart } from "@/components/Providers";
import { tk } from "@/lib/format";
import { useWishlist } from "@/lib/wishlist";
import { useUnreadTotals } from "@/lib/unreadStore";
import "./home.css";

export type HeadCat = { id: string; name: string; icon?: string | null };

const NAV: [string, string][] = [
  ["/", "Home"], ["/products?condition=new&sort=newest", "New Products"], ["/used", "Refurbished"], ["/products?deals=1", "Deals"],
  ["/mynews", "Blog"], ["/mynews/chat", "💬 Messenger"], ["/games", "🎮 Games"], ["/real_shop", "✦ 3D Mall"], ["/about-us", "About Us"], ["/contact-us", "Contact"],
];

export function SiteLogo({ size = 52 }: { size?: number }) {
  return (
    <span className="sh-logo">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <defs><linearGradient id="shbag" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse"><stop stopColor="#ff3d8b" /><stop offset="1" stopColor="#c0106a" /></linearGradient></defs>
        <path d="M14 22h36l3 32a5 5 0 0 1-5 5.5H16A5 5 0 0 1 11 54l3-32z" fill="url(#shbag)" />
        <path d="M23 26v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#c0106a" strokeWidth="4" strokeLinecap="round" />
        <path d="M21 36h4l2.5 8h12l2.5-6.5H28" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="29" cy="49" r="1.8" fill="#fff" /><circle cx="38" cy="49" r="1.8" fill="#fff" />
      </svg>
      <span className="sh-logo-t">
        <b>My-shopings<em>.com</em></b>
        <small>Shop Smart . Live Better</small>
      </span>
    </span>
  );
}

const Ico = ({ d, s = 24 }: { d: string[]; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d.map((x, i) => <path key={i} d={x} />)}</svg>
);
const IC = {
  chat: ["M4 5.5h16v10.5H9.5L5 20v-4H4V5.5Z", "M8 9.5h8", "M8 12.2h5"],
  heart: ["M12 20.5s-7.5-4.6-9.6-9.2C.9 8 2.9 4.5 6.2 4.5c2 0 3.2 1 3.8 2 .6-1 1.8-2 3.8-2 3.3 0 5.3 3.5 3.8 6.8C19.5 15.9 12 20.5 12 20.5z"],
  cart: ["M3 4h2.2l2.3 10.5a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 1.9-1.4L21 8H6.2", "M10 20.3a.6.6 0 1 0 0 .01", "M17 20.3a.6.6 0 1 0 0 .01"],
  search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M21 21l-4.3-4.3"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  user: ["M20 21v-1a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v1", "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"],
  home: ["M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-6h-6v6H5a2 2 0 0 1-2-2z"],
  gift: ["M20 12v9H4v-9", "M2 7h20v5H2z", "M12 22V7", "M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z", "M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"],
  truck: ["M1 5h13v11H1z", "M14 9h4l3 3v4h-7z", "M5.5 19.5a1.8 1.8 0 1 0 0 .01", "M17.5 19.5a1.8 1.8 0 1 0 0 .01"],
  shield: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "M8.5 12l2.5 2.5L16 9.5"],
  headset: ["M4 14v-2a8 8 0 0 1 16 0v2", "M4 14h3v5H5a1 1 0 0 1-1-1z", "M20 14h-3v5h2a1 1 0 0 0 1-1z"],
};

export default function HomeHeader({ cats }: { cats: HeadCat[] }) {
  const { user, loading } = useAuth();
  const { count } = useCart();
  const wish = useWishlist();
  const { chat: chatUnread } = useUnreadTotals();
  const router = useRouter();
  const path = usePathname() || "/";
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  // /products?… ধরনের লিংকে একাধিক আইটেম একই পাথ শেয়ার করে, তাই সেগুলো হাইলাইট করা হয় না
  const isOn = (h: string) => {
    const base = h.split("?")[0];
    if (base === "/") return path === "/";
    if (base === "/products") return false;
    return path === base || path.startsWith(base + "/");
  };

  const search = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) router.push(`/products?q=${encodeURIComponent(q.trim())}`); };

  return (
    <header className="sh-header">
      <div className="sh-strip">
        <div className="sh-wrap sh-strip-in">
          <span><Ico d={IC.truck} s={20} /> Free Shipping All Over Bangladesh</span>
          <span className="sh-strip-mid"><Ico d={IC.shield} s={20} /> 100% Secure Payment</span>
          <span className="sh-strip-mid"><Ico d={IC.headset} s={20} /> 24/7 Customer Support</span>
          {!loading && (user ? (
            <Link href="/account" className="sh-strip-user"><Ico d={IC.user} s={18} /> <span>{user.name}</span> <b>💰 {tk(user.balance)}</b></Link>
          ) : (
            <Link href="/login" className="sh-strip-user"><Ico d={IC.user} s={18} /> Login / Register</Link>
          ))}
        </div>
      </div>

      <div className="sh-main">
        <div className="sh-wrap sh-main-in">
          <button type="button" className="sh-burger" aria-label="মেনু খুলুন" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Ico d={IC.menu} s={26} /></button>
          <Link href="/" aria-label="My-shopings.com হোম" className="sh-logo-link"><SiteLogo /></Link>

          <form role="search" className="sh-search" onSubmit={search}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for products..." aria-label="পণ্য খুঁজুন" />
            <button type="submit" aria-label="খুঁজুন"><Ico d={IC.search} s={24} /></button>
          </form>

          <div className="sh-acts">
            <Link href="/wishlist" className="sh-act" aria-label="Wishlist"><span className="sh-ico"><Ico d={IC.heart} />{wish.count > 0 && <i>{wish.count}</i>}</span><span className="sh-act-l">Wishlist</span></Link>
            <Link href="/mynews/chat" className="sh-act" aria-label="Messenger"><span className="sh-ico"><Ico d={IC.chat} />{chatUnread > 0 && <i>{chatUnread}</i>}</span><span className="sh-act-l">Chat</span></Link>
            <Link href="/cart" className="sh-act" aria-label="Cart"><span className="sh-ico"><Ico d={IC.cart} />{count > 0 && <i>{count}</i>}</span><span className="sh-act-l">Cart</span></Link>
            <Link href="/account?tab=products" className="sh-seller"><Ico d={IC.gift} s={26} /><span>Become<br />Seller</span></Link>
          </div>
        </div>
      </div>

      <nav className="sh-nav" aria-label="প্রধান মেনু">
        <div className="sh-wrap sh-nav-in">
          <button type="button" className="sh-allcat" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
            <Ico d={IC.menu} s={22} /> <span>All Categories</span> <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div className="sh-links">
            {NAV.map(([h, l]) => (
              <Link key={h} href={h} aria-current={isOn(h) ? "page" : undefined} className={isOn(h) ? "on" : ""}>{h === "/" && <Ico d={IC.home} s={20} />}{l}</Link>
            ))}
          </div>
        </div>
        {open && (
          <>
            <button type="button" className="sh-scrim" aria-label="মেনু বন্ধ করুন" onClick={() => setOpen(false)} />
            <div className="sh-wrap sh-pop-wrap">
              <div className="sh-catmenu" role="menu">
                {cats.map((c) => <Link key={c.id} href={`/category/${c.id}`} role="menuitem"><span aria-hidden>{c.icon || "🛍️"}</span>{c.name}</Link>)}
                <Link href="/products" role="menuitem" className="more"><span aria-hidden>▦</span>সব পণ্য দেখুন</Link>
              </div>
            </div>
          </>
        )}
      </nav>
    </header>
  );
}
