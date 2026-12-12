import Footer from "@/components/Footer";
import SiteShell from "@/components/SiteShell";
import { getCategories } from "@/lib/api";

/** সাধারণ ওয়েবসাইটের লেআউট (Header + Footer)। /real_shop ও /admin এই লেআউটের বাইরে */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const cats = (await getCategories()).filter((c) => c.show_home !== false).map((c) => ({ id: c.id, name: c.name, icon: c.icon }));
  return <SiteShell cats={cats} footer={<Footer />}>{children}</SiteShell>;
}
