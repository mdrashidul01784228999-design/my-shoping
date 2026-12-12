import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChatRoom from "@/components/mynews/ChatRoom";

type Props = { params: Promise<{ uid: string }> };
export const metadata: Metadata = { title: "মেসেজ | মাইনিউজ", robots: { index: false } };

/** /mynews/chat/{ইউজার আইডি} — একজনের সাথে চ্যাট */
export default async function ChatRoomPage({ params }: Props) {
  const { uid } = await params;
  if (!/^[A-Za-z0-9]{2,20}$/.test(uid)) notFound();
  return <ChatRoom uid={uid.toUpperCase()} />;
}
