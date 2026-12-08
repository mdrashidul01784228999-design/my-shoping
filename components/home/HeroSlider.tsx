"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./home.css";

export type Slide = { id: number | string; title?: string | null; subtitle?: string | null; image: string; link?: string | null };

const isExternal = (h: string) => /^https?:\/\//i.test(h);

function Wrap({ href, children, label }: { href?: string | null; children: React.ReactNode; label: string }) {
  if (!href) return <div className="sh-slide-in">{children}</div>;
  return isExternal(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="sh-slide-in" aria-label={label}>{children}</a>
    : <Link href={href} className="sh-slide-in" aria-label={label}>{children}</Link>;
}

/** হোমের হিরো স্লাইডার: নিজে নিজে ঘোরে, ডট/তীর/সোয়াইপে বদলায়; ছবি অ্যাডমিন থেকে যোগ হয়। ছবি না থাকলে সুন্দর ডিফল্ট ব্যানার */
export default function HeroSlider({ slides }: { slides: Slide[] }) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const x0 = useRef<number | null>(null);

  const go = useCallback((d: number) => setI((c) => (n ? (c + d + n) % n : 0)), [n]);
  useEffect(() => { if (i >= n) setI(0); }, [n, i]);
  useEffect(() => {
    if (n < 2 || hold) return;
    const t = setInterval(() => go(1), 5500);
    return () => clearInterval(t);
  }, [n, hold, go]);

  if (!n) {
    return (
      <section className="sh-slider sh-slider-def" aria-label="স্লাইডার">
        <div className="sh-def-txt">
          <h1><span>My-shopings</span><em>.com</em></h1>
          <p className="sh-def-big">সকল পণ্য <b>হাতের মুঠোয়</b></p>
          <Link href="/products" className="sh-def-btn">এখনই অর্ডার করুন!</Link>
        </div>
        <div className="sh-def-art" aria-hidden><span>🛍️</span><span>🛒</span><span>🎁</span></div>
      </section>
    );
  }

  return (
    <section
      className="sh-slider"
      aria-roledescription="carousel"
      aria-label="স্লাইডার"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onTouchStart={(e) => { x0.current = e.touches[0].clientX; setHold(true); }}
      onTouchEnd={(e) => {
        const s = x0.current; x0.current = null; setHold(false);
        if (s === null) return;
        const d = e.changedTouches[0].clientX - s;
        if (Math.abs(d) > 40) go(d < 0 ? 1 : -1);
      }}
    >
      {slides.map((s, k) => (
        <div key={s.id} className={`sh-slide ${k === i ? "on" : ""}`} aria-hidden={k !== i} role="group" aria-roledescription="slide" aria-label={`${k + 1} / ${n}`}>
          <Wrap href={s.link} label={s.title || `স্লাইড ${k + 1}`}>
            <Image src={s.image} alt={s.title || "অফার ব্যানার"} fill unoptimized sizes="(max-width:1024px) 100vw, 900px" priority={k === 0} className="sh-slide-img" />
            {(s.title || s.subtitle) && (
              <span className="sh-cap">
                {s.title && <b>{s.title}</b>}
                {s.subtitle && <small>{s.subtitle}</small>}
              </span>
            )}
          </Wrap>
        </div>
      ))}
      {n > 1 && (
        <>
          <button type="button" className="sh-arr l" aria-label="আগের স্লাইড" onClick={() => go(-1)}>‹</button>
          <button type="button" className="sh-arr r" aria-label="পরের স্লাইড" onClick={() => go(1)}>›</button>
          <div className="sh-dots">
            {slides.map((s, k) => <button key={s.id} type="button" className={k === i ? "on" : ""} aria-label={`স্লাইড ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />)}
          </div>
        </>
      )}
    </section>
  );
}
