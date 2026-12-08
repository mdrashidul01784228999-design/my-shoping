import type { CSSProperties } from "react";

type S = { t: "cube" | "ball" | "ring" | "tri"; x: string; y: string; s: number; c1: string; c2?: string; d?: number; f?: number; dl?: number; o?: number; sm?: boolean };
const css = (a: S) => ({ "--x": a.x, "--y": a.y, "--s": `${a.s}px`, "--c1": a.c1, "--c2": a.c2 ?? a.c1, "--d": `${a.d ?? 16}s`, "--f": `${a.f ?? 7}s`, "--dl": `${a.dl ?? 0}s`, "--o": a.o ?? 0.9 }) as CSSProperties;

/** ভাসমান 3D আকৃতি (শুধু CSS — হালকা, সার্ভার কম্পোনেন্ট)। মোবাইলে কিছু আকৃতি লুকায়, মোশন বন্ধ থাকলে সব বন্ধ */
export default function Shapes3D({ items }: { items: S[] }) {
  return (
    <div className="shapes" aria-hidden>
      {items.map((a, i) => (
        <span key={i} className={`sh ${a.t}${a.sm ? " hide-sm" : ""}`} style={css(a)}>
          {a.t === "cube" && [0, 1, 2, 3, 4, 5].map((k) => <i key={k} />)}
        </span>
      ))}
    </div>
  );
}

export const PAGE_SHAPES: S[] = [
  { t: "cube", x: "3%", y: "6%", s: 44, c1: "#ff7aa8", c2: "#ff2e7e", d: 18, o: 0.55, sm: true },
  { t: "ball", x: "93%", y: "3%", s: 54, c1: "#a78bfa", c2: "#6d28d9", f: 8, o: 0.7 },
  { t: "ring", x: "90%", y: "30%", s: 46, c1: "#22d3ee", c2: "#0891b2", d: 22, o: 0.5, sm: true },
  { t: "tri", x: "1.5%", y: "42%", s: 38, c1: "#ffc83d", d: 20, f: 9, o: 0.55, sm: true },
  { t: "ball", x: "95%", y: "58%", s: 34, c1: "#ffb08a", c2: "#ff6a3d", f: 6, dl: 1, o: 0.6, sm: true },
  { t: "cube", x: "4%", y: "74%", s: 34, c1: "#67e8f9", c2: "#0ea5e9", d: 15, dl: 2, o: 0.5, sm: true },
  { t: "ring", x: "92%", y: "86%", s: 40, c1: "#f472b6", c2: "#be185d", d: 24, o: 0.5 },
];
