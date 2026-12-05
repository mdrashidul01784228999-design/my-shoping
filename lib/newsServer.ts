/** মাইনিউজের সার্ভার-সাইড (SEO) ডাটা — API থেকে ISR ক্যাশসহ আনে; ব্যর্থ হলে data=null, status=0 */
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");

export async function newsGet<T>(path: string, revalidate = 60): Promise<{ data: T | null; status: number }> {
  try {
    const res = await fetch(`${BASE}/api${path}`, { next: { revalidate }, signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } });
    return { data: res.ok ? ((await res.json()) as T) : null, status: res.status };
  } catch {
    return { data: null, status: 0 };
  }
}

/** লেখা থেকে সংক্ষিপ্ত বর্ণনা (মেটা ডেসক্রিপশনের জন্য) */
export const clip = (t: string | null | undefined, n = 155): string => {
  const x = (t ?? "").replace(/\s+/g, " ").trim();
  return x.length > n ? x.slice(0, n - 1).trimEnd() + "…" : x;
};
