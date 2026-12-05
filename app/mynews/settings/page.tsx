import type { Metadata } from "next";
import SettingsPanel from "@/components/mynews/SettingsPanel";

export const metadata: Metadata = { title: "মাইনিউজ সেটিংস", robots: { index: false, follow: false } };

/** /mynews/settings — প্রাইভেসি, নোটিফিকেশন, সাউন্ড ও ডিজাইন */
export default function MyNewsSettingsPage() {
  return <SettingsPanel />;
}
