import type { Metadata } from "next";
import ChatSplit from "@/components/mynews/ChatSplit";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** /mynews/chat/* এর সব পেজ এক দুই-পেন লেআউটে */
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <ChatSplit>{children}</ChatSplit>;
}
