"use client";

import { useRef } from "react";

/** যেকোনো কনটেন্টকে 3D টিল্ট কার্ডে মুড়ে দেয় (সার্ভার পেজ থেকেও ব্যবহার করা যায়) */
export default function Tilt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.MouseEvent) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateX(${((0.5 - y) * 14).toFixed(2)}deg) rotateY(${((x - 0.5) * 16).toFixed(2)}deg) translateY(-4px)`;
    el.style.setProperty("--gx", `${x * 100}%`); el.style.setProperty("--gy", `${y * 100}%`);
  };
  return (
    <div className="tilt-wrap">
      <div ref={ref} onMouseMove={move} onMouseLeave={() => { if (ref.current) ref.current.style.transform = ""; }} className={`card tilt ${className}`}>{children}</div>
    </div>
  );
}
