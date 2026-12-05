import type { Metadata } from "next";

/** লগইন, রেজিস্ট্রেশন, কার্ট ও অ্যাকাউন্ট — গুগলে ইনডেক্স হবে না */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
