"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import BottomNav from "./BottomNav";
import { useUnreadTotals } from "@/lib/unreadStore";
import Header from "./Header";
import ScrollUi from "./ScrollUi";
import HomeHeader, { type HeadCat } from "./home/HomeHeader";
import "./home/home.css";

/** সাইটের ফ্রেম: হোম পেজ ("/") এ নতুন হালকা শপিং-স্টাইল হেডার ও চওড়া লেআউট; বাকি পেজে আগের ডার্ক হেডার */
export default function SiteShell({ children, footer, cats }: { children: React.ReactNode; footer: React.ReactNode; cats: HeadCat[] }) {
  const home = (usePathname() || "/") === "/";
  const { chat } = useUnreadTotals();
  return (
    <>
      <ScrollUi />
      {home ? (
        <div className="sh-page">
          <HomeHeader cats={cats} />
          <main className="app-main sh-main-area">{children}</main>
        </div>
      ) : (
        <>
          <Header />
          <main className="app-main mx-auto max-w-6xl px-4 py-6 md:py-8">{children}</main>
        </>
      )}
      {footer}
      {home && (
        <Link href="/mynews/chat" className="home-chat-fab" aria-label="মেসেঞ্জার চ্যাট">💬{chat > 0 && <b>{chat}</b>}<span>চ্যাট</span></Link>
      )}
      <BottomNav />
    </>
  );
}
