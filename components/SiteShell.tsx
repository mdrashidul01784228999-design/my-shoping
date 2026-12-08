"use client";

import { usePathname } from "next/navigation";
import BottomNav from "./BottomNav";
import Header from "./Header";
import ScrollUi from "./ScrollUi";
import HomeHeader, { type HeadCat } from "./home/HomeHeader";
import "./home/home.css";

/** সাইটের ফ্রেম: হোম পেজ ("/") এ নতুন হালকা শপিং-স্টাইল হেডার ও চওড়া লেআউট; বাকি পেজে আগের ডার্ক হেডার */
export default function SiteShell({ children, footer, cats }: { children: React.ReactNode; footer: React.ReactNode; cats: HeadCat[] }) {
  const home = (usePathname() || "/") === "/";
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
      <BottomNav />
    </>
  );
}
