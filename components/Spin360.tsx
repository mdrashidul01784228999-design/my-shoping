"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * ৩৬০° ঘুরিয়ে দেখা (জামা-কাপড়, জুতা ইত্যাদি)। মাউস ক্লিক করে টেনে / আঙুলে টেনে ঘোরানো যায়; কিবোর্ডের ← → ও চলে।
 * ৩+ ছবি থাকলে ছবিগুলোই ফ্রেম (সামনে → ডান → পিছনে → বাম ক্রমে আপলোড করলে সবচেয়ে ভালো);
 * ১–২টি ছবি থাকলে ছবিটি ৩ডি কার্ডের মতো পুরো ঘুরে — পিছনের দিকে উল্টো ছবি দেখায়।
 */
export default function Spin360({ images, alt, defaultOpen = false }: { images: string[]; alt: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [auto, setAuto] = useState(false);
  const [frame, setFrame] = useState(0);
  const [angle, setAngle] = useState(0);
  const [drag, setDrag] = useState(false);
  const last = useRef(0);
  const acc = useRef(0);
  const n = images.length;
  const frames = n >= 3;
  const STEP = 26; // এতটুকু টানলে পরের ফ্রেম (px)

  const rotate = (dx: number) => {
    if (frames) { acc.current += dx; const k = Math.trunc(acc.current / STEP); if (k) { acc.current -= k * STEP; setFrame((f) => (((f - k) % n) + n) % n); } }
    else setAngle((a) => a + dx * 0.9);
  };

  useEffect(() => {
    if (!open || !auto || drag) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setAuto(false); return; }
    const t = setInterval(() => (frames ? setFrame((f) => (f + 1) % n) : setAngle((a) => a + 3)), frames ? 160 : 30);
    return () => clearInterval(t);
  }, [open, auto, drag, frames, n]);

  if (!n) return null;
  return (
    <div className="mt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn btn-ghost btn-sm w-full justify-center">🔄 {open ? "৩৬০° ভিউ বন্ধ করুন" : "৩৬০° ঘুরিয়ে দেখুন (মাউস টেনে)"}</button>
      {open && (
        <div className="card mt-2 p-3">
          <div
            role="group" tabIndex={0} aria-label={`${alt} — ৩৬০° ভিউ; মাউস বা আঙুল টেনে ঘোরান, অথবা কিবোর্ডের বাম-ডান তীর চাপুন`}
            className="relative aspect-[6/5] cursor-grab touch-pan-y select-none overflow-hidden rounded-xl bg-black/20 active:cursor-grabbing"
            style={frames ? undefined : { perspective: 900 }}
            onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); last.current = e.clientX; setDrag(true); setAuto(false); }}
            onPointerMove={(e) => { if (!drag) return; const dx = e.clientX - last.current; last.current = e.clientX; rotate(dx); }}
            onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}
            onKeyDown={(e) => { if (e.key === "ArrowLeft") { e.preventDefault(); rotate(STEP); } if (e.key === "ArrowRight") { e.preventDefault(); rotate(-STEP); } }}
          >
            {frames ? images.map((u, k) => (
              <Image key={u + k} src={u} alt={k === frame ? `${alt} — কোণ ${k + 1}` : ""} fill unoptimized draggable={false} className="object-contain" style={{ visibility: k === frame ? "visible" : "hidden" }} />
            )) : (
              <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: `rotateY(${angle}deg)` }}>
                <div className="absolute inset-0" style={{ backfaceVisibility: "hidden" }}><Image src={images[0]} alt={alt} fill unoptimized draggable={false} className="object-contain" /></div>
                <div className="absolute inset-0" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
                  <Image src={images[1] ?? images[0]} alt="" fill unoptimized draggable={false} className="object-contain" style={images[1] ? undefined : { transform: "scaleX(-1)", filter: "brightness(.78)" }} />
                </div>
              </div>
            )}
            <span className="badge absolute bottom-2 left-2 bg-black/60">↔ টেনে ঘোরান</span>
            {frames && <span className="badge absolute bottom-2 right-2 bg-black/60">{frame + 1}/{n}</span>}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => rotate(STEP)} aria-label="বামে ঘোরান">⟲</button>
            <button type="button" className={`btn btn-sm ${auto ? "btn-gold" : "btn-ghost"}`} onClick={() => setAuto((v) => !v)} aria-pressed={auto}>{auto ? "⏸ থামান" : "▶ নিজে নিজে ঘুরুক"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => rotate(-STEP)} aria-label="ডানে ঘোরান">⟳</button>
          </div>
          {frames ? null : <p className="muted mt-2 text-xs">টিপ: বিক্রেতা সামনে-পিছনের আলাদা ছবি দিলে পিছনের দিক আসল ছবিতে দেখা যায়।</p>}
        </div>
      )}
    </div>
  );
}
