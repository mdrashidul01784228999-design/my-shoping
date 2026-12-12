import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

/** পুরনো ক্যাটাগরি/ব্র্যান্ড পেজেও নতুন সাইটের একই Header + Footer (থিম মেলানো) */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <div className="app-main min-h-[70vh]"><div className="page-in">{children}</div></div>
      <Footer />
      <BottomNav />
    </>
  );
}
