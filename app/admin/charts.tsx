"use client";

import { useId } from "react";
import { compact } from "@/lib/format";

/** হালকা SVG চার্ট (কোনো লাইব্রেরি লাগে না) — ড্যাশবোর্ডের ডোনাট, বার ও এরিয়া চার্ট */

export function Donut({ parts, size = 120, label }: { parts: { v: number; c: string }[]; size?: number; label?: string }) {
  const total = parts.reduce((a, p) => a + p.v, 0);
  const r = 44, C = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label ?? "ডোনাট চার্ট"} className="shrink-0">
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="14" style={{ stroke: "var(--track)" }} />
      {total > 0 && parts.map((p, i) => {
        const len = (p.v / total) * C;
        const el = <circle key={i} cx="60" cy="60" r={r} fill="none" stroke={p.c} strokeWidth="14" strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" strokeLinecap="butt" />;
        off += len; return el;
      })}
    </svg>
  );
}

export function Bars({ values, labels, height = 96, color = "var(--accent)", fmt }: { values: number[]; labels?: string[]; height?: number; color?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label="বার চার্ট">
      {values.map((v, i) => (
        <div key={i} className="group relative flex-1" style={{ height: "100%" }}>
          <div className="absolute bottom-0 w-full rounded-full transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(v ? 8 : 3, (v / max) * 100)}%`, background: color, opacity: v ? 1 : 0.25 }} />
          <span className="pointer-events-none absolute -top-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-[10px] group-hover:block">{labels?.[i] ? labels[i] + ": " : ""}{fmt ? fmt(v) : v}</span>
        </div>
      ))}
    </div>
  );
}

export function Area({ values, labels, height = 190, color = "#22c993", fmt, yFmt = compact }: { values: number[]; labels?: string[]; height?: number; color?: string; fmt?: (n: number) => string; yFmt?: (n: number) => string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const xh = labels ? 20 : 0; // নিচের তারিখ লেখার জায়গা
  const W = 600, H = Math.max(60, height - xh), padT = 8, padB = 4;
  const max = Math.max(1, ...values) * 1.1;
  const n = Math.max(1, values.length - 1);
  const yOf = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const pts = values.map((v, i) => [(i / n) * W, yOf(v)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = pts.length ? `${line} L${W},${H - padB} L0,${H - padB} Z` : "";
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => f * max / 1.1);
  const step = Math.max(1, Math.ceil(values.length / 5));
  const showX = (i: number) => i % step === 0 || i === values.length - 1;
  return (
    <div className="flex w-full gap-2" role="img" aria-label="এরিয়া চার্ট" style={{ height }}>
      <div className="relative w-9 shrink-0 text-right text-[10px] leading-none text-[var(--muted)] sm:w-11" style={{ height: H }} aria-hidden="true">
        {ticks.map((t, i) => <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: yOf(t) }}>{yFmt(t)}</span>)}
      </div>
      <div className="min-w-0 flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" preserveAspectRatio="none" style={{ height: H }}>
          <defs><linearGradient id={`g${uid}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: color }} stopOpacity=".38" /><stop offset="1" style={{ stopColor: color }} stopOpacity="0" /></linearGradient></defs>
          {ticks.map((t, i) => <line key={i} x1="0" x2={W} y1={yOf(t)} y2={yOf(t)} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" style={{ stroke: "var(--grid)" }} />)}
          <path d={area} fill={`url(#g${uid})`} />
          <path d={line} fill="none" style={{ stroke: color }} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="transparent"><title>{(labels?.[i] ? labels[i] + ": " : "") + (fmt ? fmt(values[i]) : values[i])}</title></circle>)}
        </svg>
        {labels && (
          <div className="relative text-[10px] text-[var(--muted)]" style={{ height: xh }} aria-hidden="true">
            {labels.map((l, i) => showX(i) && <span key={i} className="absolute top-1.5 whitespace-nowrap" style={{ left: `${(i / n) * 100}%`, transform: i === 0 ? "none" : i === values.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}>{l}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}

export function Progress({ pct, color = "#22c993" }: { pct: number; color?: string }) {
  return <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--track)]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} /></div>;
}
