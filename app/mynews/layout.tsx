import type { Metadata, Viewport } from "next";
import "@/components/mynews/mynews.css";
import MnShell from "@/components/mynews/MnShell";

export const metadata: Metadata = { applicationName: "মাইনিউজ" };
export const viewport: Viewport = { themeColor: "#07070d", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

/**
 * মাইনিউজের নিজস্ব লেআউট — সাইটের ওপরের বার (Header), Footer ও নিচের নেভ নেই।
 * শুধু মাইনিউজের অপশন: সব পোস্ট · সাবস্ক্রাইব · আমার পোস্ট · আয় (মোবাইলে অ্যাপের মতো নিচের বার)।
 */
export default function MyNewsLayout({ children }: { children: React.ReactNode }) {
  return <MnShell>{children}</MnShell>;
}
