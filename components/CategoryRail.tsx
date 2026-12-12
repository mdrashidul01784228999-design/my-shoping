"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Category } from "@/lib/product";

/** অ্যাপ-স্টাইল ক্যাটাগরি রেল: আঙুলে/মাউসে সাইডে স্ক্রল, ট্যাপ করলেই নিচের পণ্য বদলে যায়; নিচে স্ক্রল-প্রগ্রেস বার */
export default function CategoryRail({ categories, active, basePath, keep }: { categories: Category[]; active: string; basePath: string; keep: Record<string, string> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cur, setCur] = useState(active);
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: true });

  useEffect(() => setCur(active), [active]);
  // লোড চলাকালীন নিচের তালিকা ঝাপসা + শিমার (CSS: body[data-cat-loading])
  useEffect(() => { document.body.toggleAttribute("data-cat-loading", pending); return () => document.body.removeAttribute("data-cat-loading"); }, [pending]);

  const sync = () => {
    const el = box.current; if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const ratio = max > 0 ? el.scrollLeft / max : 0, size = el.scrollWidth ? el.clientWidth / el.scrollWidth : 1;
    if (bar.current) { bar.current.style.width = `${Math.max(12, size * 100)}%`; bar.current.style.transform = `translateX(${ratio * (100 / Math.max(size, 0.01) - 100)}%)`; }
    setEdge({ l: el.scrollLeft > 6, r: el.scrollLeft < max - 6 });
  };
  useEffect(() => {
    const el = box.current; if (!el) return;
    const on = el.querySelector<HTMLElement>("[data-on]");
    if (on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.clientWidth) / 2, behavior: "smooth" });
    sync();
  }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sync(); window.addEventListener("resize", sync); return () => window.removeEventListener("resize", sync); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const href = (id: string) => {
    if (basePath.startsWith("/category")) return id ? `/category/${id}` : "/products";
    const qs = new URLSearchParams(keep); if (id) qs.set("category", id);
    return qs.toString() ? `/products?${qs}` : "/products";
  };
  const go = (e: React.MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); setCur(id);
    start(() => router.push(href(id), { scroll: false }));
    const top = (root.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 64;
    if (window.scrollY > top + 80) window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };
  const nudge = (d: number) => box.current?.scrollBy({ left: d * (box.current.clientWidth * 0.7), behavior: "smooth" });

  return (
    <div ref={root} className="cat-rail" data-l={edge.l ? 1 : 0} data-r={edge.r ? 1 : 0}>
      <button type="button" aria-label="আগের ক্যাটাগরি" className="cat-arrow l" onClick={() => nudge(-1)}>‹</button>
      <div ref={box} onScroll={sync} className="cat-scroll" role="tablist" aria-label="ক্যাটাগরি">
        <Link href={href("")} role="tab" aria-selected={!cur} data-on={!cur ? "" : undefined} onClick={(e) => go(e, "")} className={`cat-chip ${!cur ? "on" : ""}`}>
          <i>✨</i><b>সব পণ্য</b>
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={href(c.id)} role="tab" aria-selected={cur === c.id} data-on={cur === c.id ? "" : undefined} onClick={(e) => go(e, c.id)} className={`cat-chip ${cur === c.id ? "on" : ""}`}>
            <i>{c.icon || "🛍️"}</i><b>{c.name}</b>{c.count != null && <em>{c.count.toLocaleString("bn-BD")}</em>}
          </Link>
        ))}
      </div>
      <button type="button" aria-label="পরের ক্যাটাগরি" className="cat-arrow r" onClick={() => nudge(1)}>›</button>
      <div className="cat-track"><span ref={bar} /></div>
    </div>
  );
}
