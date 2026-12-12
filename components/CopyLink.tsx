"use client";

import { useEffect, useState } from "react";
import { copyText } from "./ShareBox";
import { toast } from "@/lib/toast";

/** লিংক কপি / মোবাইলে শেয়ার বাটন (path দিলে বর্তমান ডোমেইন যোগ হয়) */
export default function CopyLink({ path, name, className = "" }: { path: string; name: string; className?: string }) {
  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setOrigin(window.location.origin); setCanShare(typeof navigator.share === "function"); }, []);
  const url = origin + path;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <input readOnly aria-label="স্টোর লিংক" className="input min-w-0 flex-1 !py-1.5 text-xs" value={url} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn btn-sm" onClick={async () => { if (await copyText(url)) toast.success("লিংক কপি হয়েছে"); else toast.error("কপি হয়নি — লিংকটি নিজে সিলেক্ট করে কপি করুন"); }}>📋 কপি</button>
      {canShare && <button type="button" className="btn btn-gold btn-sm" onClick={() => navigator.share({ title: name, url }).catch(() => {})}>📤 শেয়ার</button>}
    </div>
  );
}
