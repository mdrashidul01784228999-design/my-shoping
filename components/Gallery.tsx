"use client";

import Image from "next/image";
import { useRef, useState } from "react";

/** পণ্যের সব ছবি: বড় ছবি + নিচে ছোট থাম্বনেইল। মোবাইলে সোয়াইপ, পিসিতে তীর/থাম্বনেইল ক্লিক */
export default function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  const x0 = useRef<number | null>(null);
  const n = images.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);

  return (
    <div>
      <div
        className="card relative aspect-[6/5] touch-pan-y select-none overflow-hidden"
        onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (x0.current !== null && n > 1) { const dx = e.changedTouches[0].clientX - x0.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); } x0.current = null; }}
      >
        <Image key={images[i]} src={images[i]} alt={`${alt} — ছবি ${i + 1}`} fill unoptimized priority={i === 0} className="object-cover" />
        {n > 1 && (
          <>
            <button type="button" aria-label="আগের ছবি" onClick={() => go(-1)} className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg hover:bg-black/75">‹</button>
            <button type="button" aria-label="পরের ছবি" onClick={() => go(1)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg hover:bg-black/75">›</button>
            <span className="badge absolute bottom-2 right-2 bg-black/60">{i + 1}/{n}</span>
          </>
        )}
      </div>
      {n > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((u, k) => (
            <li key={u + k} className="shrink-0">
              <button type="button" onClick={() => setI(k)} aria-label={`ছবি ${k + 1}`} className={`relative block h-16 w-20 overflow-hidden rounded-lg border-2 ${k === i ? "border-[var(--gold)]" : "border-transparent opacity-70 hover:opacity-100"}`}>
                <Image src={u} alt="" fill unoptimized sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
