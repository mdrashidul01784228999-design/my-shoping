import Link from "next/link";

export default function Pagination({ basePath, params, page, last }: { basePath: string; params: Record<string, string>; page: number; last: number }) {
  if (last <= 1) return null;
  const href = (p: number) => {
    const qs = new URLSearchParams(params);
    if (p > 1) qs.set("page", String(p)); else qs.delete("page");
    return qs.toString() ? `${basePath}?${qs}` : basePath;
  };
  const nums: number[] = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(last, page + 2); i++) nums.push(i);

  return (
    <nav aria-label="পেজ" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link rel="prev" href={href(page - 1)} className="chip">← আগের</Link>}
      {nums[0] > 1 && <><Link href={href(1)} className="chip">১</Link><span className="muted">…</span></>}
      {nums.map((n) => <Link key={n} href={href(n)} className={`chip ${n === page ? "chip-on" : ""}`} aria-current={n === page ? "page" : undefined}>{n.toLocaleString("bn-BD")}</Link>)}
      {nums[nums.length - 1] < last && <><span className="muted">…</span><Link href={href(last)} className="chip">{last.toLocaleString("bn-BD")}</Link></>}
      {page < last && <Link rel="next" href={href(page + 1)} className="chip">পরের →</Link>}
    </nav>
  );
}
