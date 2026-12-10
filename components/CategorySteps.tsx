import Link from "next/link";

export type StepItem = { label: string; href?: string };

/**
 * কেনার ধাপ-দেখানো বার: ১ ক্যাটাগরি → ২ ব্র্যান্ড → ৩ পণ্য (ব্র্যান্ড নেই এমন ক্যাটাগরিতে: ১ ক্যাটাগরি → ২ পণ্য)।
 * সম্পন্ন ধাপে ট্যাপ করলে সেই ধাপে ফেরা যায় (ক্যাটাগরি/ব্র্যান্ড বদলানো)।
 */
export default function CategorySteps({ steps, current }: { steps: StepItem[]; current: number }) {
  return (
    <ol aria-label="কেনার ধাপ" className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
      {steps.map((s, i) => {
        const done = i < current, now = i === current;
        const dot = (
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${now ? "bg-[var(--gold)] text-[#2a1d00]" : done ? "bg-emerald-500 text-white" : "bg-white/10 text-white/60"}`}>
            {done ? "✓" : (i + 1).toLocaleString("bn-BD")}
          </span>
        );
        const label = <span className={`max-w-[11rem] truncate ${now ? "font-bold" : done ? "" : "muted"}`}>{s.label}</span>;
        return (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="muted">›</span>}
            {done && s.href
              ? <Link href={s.href} className="flex items-center gap-1.5 hover:underline" title={`${s.label} — এই ধাপে ফিরুন`}>{dot}{label}</Link>
              : <span aria-current={now ? "step" : undefined} className="flex items-center gap-1.5">{dot}{label}</span>}
          </li>
        );
      })}
    </ol>
  );
}
