import type { Metadata } from "next";
import { GroupList } from "@/components/mynews/GroupChat";

export const metadata: Metadata = { title: "গ্রুপ চ্যাট | মাইনিউজ", robots: { index: false } };

/** /mynews/chat/groups — আমার গ্রুপ ও নতুন গ্রুপ */
export default function GroupsPage() {
  return <GroupList />;
}
