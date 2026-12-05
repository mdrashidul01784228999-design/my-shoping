import type { Metadata } from "next";
import SettingsPanel from "@/components/SettingsPanel";

export const metadata: Metadata = { title: "সেটিংস – থিম ও ইফেক্ট", robots: { index: false, follow: true } };

export default function SettingsPage() {
  return <SettingsPanel />;
}
