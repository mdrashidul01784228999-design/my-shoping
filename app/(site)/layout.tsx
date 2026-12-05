import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import Header from "@/components/Header";
import ScrollUi from "@/components/ScrollUi";

/** সাধারণ ওয়েবসাইটের লেআউট (Header + Footer)। /real_shop ও /admin এই লেআউটের বাইরে */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ScrollUi />
      <Header />
      <main className="app-main mx-auto max-w-6xl px-4 py-6 md:py-8">{children}</main>
      <Footer />
      <BottomNav />
    </>
  );
}
