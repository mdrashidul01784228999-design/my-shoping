"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearRecent, getRecent, type MiniProduct } from "@/lib/extra";
import { fixUrl } from "@/lib/product";
import { getToken } from "@/lib/client";

const firstImg = (p: MiniProduct) => {
  let img = p.image || "";
  if (!img && p.images) { try { const j = JSON.parse(p.images); if (Array.isArray(j) && j[0]) img = String(j[0]); } catch { img = String(p.images).split(",")[0]; } }
  return img ? fixUrl(img) : "";
};

/** সম্প্রতি দেখা পণ্য — GET /api/my/recent */
export default function RecentPage() {
  const [list, setList] = useState<MiniProduct[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!getToken()) { setList([]); setErr("সম্প্রতি দেখা পণ্য দেখতে লগইন করুন"); return; }
    getRecent().then((r) => setList(r.products)).catch((e) => { setList([]); setErr((e as Error).message); });
  }, []);

  return (
    <main className="mx-auto max-w-5xl p-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">🕘 সম্প্রতি দেখা</h1>
        {!!list?.length && <button className="btn" onClick={async () => { await clearRecent(); setList([]); }}>🗑️ মুছুন</button>}
      </div>
      {err && <p role="alert" className="mb-3 text-sm text-[var(--red)]">{err}</p>}
      {list === null && <p className="muted">লোড হচ্ছে…</p>}
      {list && !list.length && !err && <p className="muted">এখনও কোনো পণ্য দেখেননি।</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {list?.map((p) => (
          <Link key={p.id} href={`/products/${p.slug}`} className="card overflow-hidden">
            <div className="aspect-square bg-black/10">{firstImg(p) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={firstImg(p)} alt={p.name} className="h-full w-full object-cover" loading="lazy" />}</div>
            <div className="p-2 text-sm"><div className="line-clamp-2 font-semibold">{p.name}</div><b>৳{Number(p.price).toLocaleString("bn-BD")}</b></div>
          </Link>
        ))}
      </div>
    </main>
  );
}
