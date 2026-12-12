"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ShapeId } from "@/lib/landingThemes";

const Scene = dynamic(() => import("./Scene3D"), { ssr: false, loading: () => null });

/** WebGL আছে কি না */
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

/** ৩ডি শোকেস: স্ক্রিনের কাছে এলে চালু, দূরে গেলে থামে (ফোনের ব্যাটারি/স্পিড বাঁচাতে); WebGL না থাকলে CSS অরব */
export default function Product3D({ shape, colors, label, className = "" }: { shape: ShapeId; colors: { a: string; b: string; c: string }; label: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [seen, setSeen] = useState(false);
  const [vis, setVis] = useState(false);
  const [still, setStill] = useState(false);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    setOk(hasWebGL()); setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); setSmall(window.innerWidth < 640);
    const el = box.current; if (!el || !("IntersectionObserver" in window)) { setSeen(true); setVis(true); return; }
    const io = new IntersectionObserver(([e]) => { setVis(e.isIntersecting); if (e.isIntersecting) setSeen(true); }, { rootMargin: "150px" });
    io.observe(el); return () => io.disconnect();
  }, []);

  const orb = <div className="lp-orb" style={{ background: `radial-gradient(circle at 30% 30%, #fff8, ${colors.a} 35%, ${colors.b} 70%, ${colors.c})` }} />;
  return (
    <div ref={box} role="img" aria-label={label} className={`lp-3d ${className}`}>
      {ok === false ? orb : seen && ok ? <Scene shape={shape} colors={colors} active={vis} still={still} small={small} fallback={orb} /> : null}
    </div>
  );
}
