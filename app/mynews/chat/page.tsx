import type { Metadata } from "next";

export const metadata: Metadata = { title: "মাইনিউজ মেসেঞ্জার", robots: { index: false } };

/** /mynews/chat — ডান পেনের খালি অবস্থা (শুধু কম্পিউটারে দেখা যায়; মোবাইলে তালিকাই পুরো স্ক্রিন) */
export default function ChatHome() {
  return (
    <div className="mn-chat-empty">
      <span className="mn-chat-empty-ic">💬</span>
      <p className="text-lg font-extrabold">আপনার মেসেজ</p>
      <p className="muted text-sm">বাঁ দিক থেকে কাউকে বেছে নিয়ে কথা বলুন।</p>
    </div>
  );
}
