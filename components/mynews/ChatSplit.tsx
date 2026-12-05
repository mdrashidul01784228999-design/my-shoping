"use client";

import { usePathname } from "next/navigation";
import ChatList from "./ChatList";

/**
 * মেসেঞ্জারের লেআউট: কম্পিউটারে বাঁয়ে তালিকা + ডানে চ্যাট (দুই পেন); মোবাইলে একবারে একটি স্ক্রিন (তালিকা → চ্যাট), অ্যাপের মতো।
 * তালিকা একবারই লোড হয়, চ্যাট বদলালেও থাকে।
 */
export default function ChatSplit({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const room = /^\/mynews\/chat\/[^/]+/.test(path);
  return (
    <div className="mn-split" data-room={room ? "1" : "0"}>
      <aside className="mn-split-l" aria-label="কথোপকথন"><ChatList /></aside>
      <section className="mn-split-r">{children}</section>
    </div>
  );
}
