"use client";

import { useEffect, useRef, useState } from "react";

export type Pt = { lat: number; lng: number };
type Props = { courier?: Pt | null; dest?: Pt | null; className?: string };

const TILE = 256;
const Z = 16;
const lng2x = (lng: number, z: number) => ((lng + 180) / 360) * 2 ** z * TILE;
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z * TILE;
};

/** সবচেয়ে ছোট জুম যেখানে দুটো পয়েন্টই দেখা যায় (১৪–১৭ এর মধ্যে) */
function fitZoom(a: Pt, b: Pt | null, w: number, h: number): number {
  if (!b) return Z;
  for (let z = 17; z >= 12; z--) {
    const dx = Math.abs(lng2x(a.lng, z) - lng2x(b.lng, z)), dy = Math.abs(lat2y(a.lat, z) - lat2y(b.lat, z));
    if (dx < w * 0.7 && dy < h * 0.7) return z;
  }
  return 12;
}

/** কোনো লাইব্রেরি ছাড়া ছোট মানচিত্র (OpenStreetMap টাইল) — কুরিয়ার নরমভাবে সরে (CSS transition), গন্তব্য 📍 */
export default function LiveMap({ courier, dest, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 280 });
  useEffect(() => {
    const el = box.current; if (!el) return;
    const upd = () => setSize({ w: el.clientWidth || 360, h: el.clientHeight || 280 });
    upd();
    const ro = new ResizeObserver(upd); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const focus = courier ?? dest ?? null;
  if (!focus) {
    return <div ref={box} className={`grid place-items-center rounded-2xl border border-[var(--line)] bg-black/20 p-6 text-center text-sm ${className}`} style={{ minHeight: 220 }}>
      <span className="muted">🗺️ কুরিয়ারের লাইভ লোকেশন এলে এখানে মানচিত্র দেখা যাবে</span></div>;
  }
  const z = fitZoom(courier ?? dest!, courier && dest ? dest : null, size.w, size.h);
  // দুটো থাকলে মাঝখানে, একটা থাকলে সেটা মাঝখানে
  const mid = courier && dest ? { lat: (courier.lat + dest.lat) / 2, lng: (courier.lng + dest.lng) / 2 } : focus;
  const cx = lng2x(mid.lng, z), cy = lat2y(mid.lat, z);
  const left = cx - size.w / 2, top = cy - size.h / 2;
  const x0 = Math.floor(left / TILE), x1 = Math.floor((left + size.w) / TILE);
  const y0 = Math.floor(top / TILE), y1 = Math.floor((top + size.h) / TILE);
  const max = 2 ** z;
  const tiles: { k: string; x: number; y: number; u: string }[] = [];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (ty < 0 || ty >= max) continue;
    const wx = ((tx % max) + max) % max;
    tiles.push({ k: `${z}/${tx}/${ty}`, x: tx * TILE - left, y: ty * TILE - top, u: `https://tile.openstreetmap.org/${z}/${wx}/${ty}.png` });
  }
  const pos = (p: Pt) => ({ x: lng2x(p.lng, z) - left, y: lat2y(p.lat, z) - top });
  const c = courier ? pos(courier) : null, d = dest ? pos(dest) : null;

  return (
    <div ref={box} className={`relative overflow-hidden rounded-2xl border border-[var(--line)] bg-slate-200 ${className}`} style={{ minHeight: 260, touchAction: "pan-y" }} aria-label="লাইভ মানচিত্র">
      {tiles.map((t) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={t.k} src={t.u} alt="" draggable={false} width={TILE} height={TILE} loading="eager" decoding="async"
          style={{ position: "absolute", left: t.x, top: t.y, width: TILE, height: TILE, maxWidth: "none", userSelect: "none" }} />
      ))}
      {d && <span style={{ position: "absolute", left: d.x, top: d.y, transform: "translate(-50%,-100%)", fontSize: 28, filter: "drop-shadow(0 3px 3px rgba(0,0,0,.45))" }} title="ডেলিভারি পয়েন্ট">📍</span>}
      {c && (
        <span style={{ position: "absolute", left: c.x, top: c.y, transform: "translate(-50%,-50%)", transition: "left 4.5s linear, top 4.5s linear", fontSize: 30, filter: "drop-shadow(0 3px 3px rgba(0,0,0,.45))" }} title="কুরিয়ার">
          <span className="absolute inset-0 -m-2 animate-ping rounded-full bg-pink-500/30" aria-hidden />🛵
        </span>
      )}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-1 right-1 rounded bg-white/80 px-1.5 text-[10px] text-slate-700">© OpenStreetMap</a>
    </div>
  );
}
