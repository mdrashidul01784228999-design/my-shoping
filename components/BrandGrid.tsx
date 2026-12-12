import Link from "next/link";
import { fixUrl, type Brand } from "@/lib/product";

/** ব্র্যান্ডের লোগো — ছবি না থাকলে ব্র্যান্ডের রঙে নামের প্রথম অক্ষর */
export function BrandMark({ b, size = 56 }: { b: Pick<Brand, "name" | "logo" | "color">; size?: number }) {
  const logo = fixUrl(b.logo);
  const c = b.color || "#475569";
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt={`${b.name} লোগো`} width={size} height={size} loading="lazy" className="rounded-2xl bg-white object-contain p-1.5" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid place-items-center rounded-2xl font-extrabold text-white shadow-lg" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${c}, ${c}99)` }}>
      {Array.from(b.name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** ক্যাটাগরির (যেমন মোবাইল) ব্র্যান্ড — নাম ও ছবিসহ; ক্লিক করলে ওই ব্র্যান্ডের পণ্য */
export default function BrandGrid({ brands, active, hrefFor, title = "ব্র্যান্ড অনুযায়ী দেখুন" }: { brands: Brand[]; active?: string; hrefFor: (slug: string | null) => string; title?: string }) {
  const list = [...brands].sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  return (
    <section aria-label={title} className="card mb-4 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">🏷️ <span className="gold-text">{title}</span></h2>
        {active && <Link href={hrefFor(null)} className="btn btn-ghost btn-sm">✕ ব্র্যান্ড ফিল্টার সরান</Link>}
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {list.map((b) => {
          const on = active === b.id;
          return (
            <li key={b.id}>
              <Link href={hrefFor(on ? null : b.id)} aria-current={on ? "true" : undefined} title={b.name}
                className={`flex h-full flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition hover:-translate-y-0.5 ${on ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-white/10 hover:border-white/30"} ${!b.count && !on ? "opacity-60" : ""}`}>
                <BrandMark b={b} />
                <span className="line-clamp-1 w-full text-xs font-bold">{b.name}</span>
                <span className="muted text-[10px]">{(b.count ?? 0).toLocaleString("bn-BD")}টি পণ্য</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
