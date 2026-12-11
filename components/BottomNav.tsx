"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./Providers";
import { useUnreadTotals } from "@/lib/unreadStore";

const ic = {
  home: <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10" />,
  bag: <path d="M6 8h12l1 12H5L6 8Zm3 0V6a3 3 0 0 1 6 0v2" />,
  cube: <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12v9m0-9L4 7.5" />,
  cart: <path d="M3 4h2.2l2 11h10.4l2-8H6.4M9.5 20a1 1 0 1 0 0 .01M16.5 20a1 1 0 1 0 0 .01" />,
  
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8.5c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5" />,
} as const;
const Svg = ({ k }: { k: keyof typeof ic }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ic[k]}</svg>
);

/** মোবাইলে অ্যাপ-স্টাইল ভাসমান ৩D নিচের ট্যাব বার (ডেস্কটপে লুকানো) */
export default function BottomNav() {
  const path = usePathname() || "/";
  const { count } = useCart();
  const { chat } = useUnreadTotals();
  if (path === "/login" || path === "/register") return null;
  const on = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  const tabs = [
    { href: "/", label: "হোম", k: "home" as const },
    { href: "/products", label: "পণ্য", k: "bag" as const },
    { href: "/real_shop", label: "৩D মল", k: "cube" as const, fab: true },
        { href: "/cart", label: "কার্ট", k: "cart" as const, badge: count },
    { href: "/account", label: "আমি", k: "user" as const },
  ];
  return (
    <nav className="dock" aria-label="অ্যাপ মেনু">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={on(t.href) ? "page" : undefined} className={t.fab ? "dock-fab" : ""} data-haptic>
          {t.fab ? <span className="fab-ic"><Svg k={t.k} /></span> : <span className="relative"><Svg k={t.k} />{!!t.badge && <b className="dock-badge">{t.badge}</b>}</span>}
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
