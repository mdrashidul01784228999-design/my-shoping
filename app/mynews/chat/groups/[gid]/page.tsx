import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupRoom } from "@/components/mynews/GroupChat";

type Props = { params: Promise<{ gid: string }> };
export const metadata: Metadata = { title: "গ্রুপ চ্যাট | মাইনিউজ", robots: { index: false } };

/** /mynews/chat/groups/{গ্রুপ আইডি} — গ্রুপের চ্যাট */
export default async function GroupRoomPage({ params }: Props) {
  const { gid } = await params;
  if (!/^\d{1,12}$/.test(gid)) notFound();
  return <GroupRoom gid={Number(gid)} />;
}
