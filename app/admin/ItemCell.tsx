"use client";

import Link from "next/link";
import { useState } from "react";
import type { OrderItem } from "@/lib/format";
import { fixUrl } from "@/lib/product";
import Icon from "./icons";

type It = Pick<OrderItem, "name"> & Partial<Pick<OrderItem, "slug" | "image" | "link">>;

/** পণ্যের ছবি (না থাকলে/লোড না হলে নামের প্রথম অক্ষর) */
export function Thumb({ it, size = 40 }: { it?: It; size?: number }) {
  const [bad, setBad] = useState(false);
  const src = fixUrl(it?.image);
  const st = { width: size, height: size };
  if (src && !bad) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={it?.name ?? ""} loading="lazy" onError={() => setBad(true)} style={st} className="shrink-0 rounded-lg bg-[var(--surface-2)] object-cover ring-1 ring-[var(--line-2)]" />;
  }
  return <span style={st} className="grid shrink-0 place-items-center rounded-lg bg-[var(--tint)] text-sm font-bold text-[var(--accent)] ring-1 ring-[var(--line-2)]">{it?.name?.[0] ?? "•"}</span>;
}

/** পণ্যের নাম → সাইটের পণ্য পেজে লিংক (নতুন ট্যাবে); পণ্যে আলাদা সোর্স লিংক থাকলে ↗ আইকনও */
export function ProductName({ it, className = "" }: { it: It; className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 ${className}`}>
      {it.slug
        ? <Link href={`/products/${it.slug}`} target="_blank" rel="noopener" className="line-clamp-1 hover:text-[var(--accent)] hover:underline" title="পণ্যের পেজ দেখুন">{it.name}</Link>
        : <span className="line-clamp-1" title="পণ্যটি এখন আর নেই">{it.name}</span>}
      {it.link && <a href={it.link} target="_blank" rel="noopener noreferrer" className="muted shrink-0 hover:text-[var(--accent)]" title="পণ্যের লিংক (সোর্স)" aria-label="পণ্যের লিংক খুলুন"><span className="block h-3.5 w-3.5"><Icon n="external" /></span></a>}
    </span>
  );
}

/** ছবি + নাম-লিংক এক সারিতে (অর্ডার টেবিলের জন্য) */
export function ItemCell({ it, size = 40 }: { it: It; size?: number }) {
  return <div className="flex items-center gap-3"><Thumb it={it} size={size} /><ProductName it={it} className="font-semibold" /></div>;
}
