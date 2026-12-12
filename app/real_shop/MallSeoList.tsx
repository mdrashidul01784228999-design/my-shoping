import JsonLd from "../seo/JsonLd";
import { abs } from "../seo/site";

const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

type Shop = { id: string | number; name: string; subtitle?: string };
type Prod = { id: string | number; shopId?: string | number; name: string; price: number | string; image?: string | null };

async function get(path: string): Promise<any[]> {
  if (!BASE) return [];
  try {
    const res = await fetch(`${BASE}${path}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const j = await res.json();
    const list = Array.isArray(j) ? j : j?.shops ?? j?.products ?? j?.data ?? [];
    return Array.isArray(list) ? list : [];
  } catch {
    return []; // API বন্ধ থাকলেও পেজ ভাঙবে না
  }
}

/** Google-এর জন্য ক্রল-যোগ্য দোকান/পণ্য তালিকা + ItemList schema (3D canvas-এর ভেতরের কনটেন্ট Google দেখে না) */
export default async function MallSeoList() {
  const [shops, products] = (await Promise.all([get("/api/shops"), get("/api/products")])) as [Shop[], Prod[]];
  if (!shops.length) return null;

  const by = new Map<string, Prod[]>();
  products.forEach((p) => {
    const k = String(p.shopId);
    by.set(k, [...(by.get(k) ?? []), p]);
  });

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "3D শপিং মলের পণ্য",
    itemListElement: products.slice(0, 100).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        ...(p.image && /^https?:\/\//i.test(p.image) ? { image: p.image } : {}),
        offers: { "@type": "Offer", price: String(p.price), priceCurrency: "BDT", url: abs("/real_shop") },
      },
    })),
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 text-sm text-slate-300">
      <JsonLd data={itemList} />
      <h2 className="mb-4 text-lg font-bold">মলের দোকান ও পণ্যের তালিকা</h2>
      {shops.map((s) => (
        <div key={String(s.id)} className="mb-4">
          <h3 className="font-semibold">{s.name}{s.subtitle ? ` – ${s.subtitle}` : ""}</h3>
          <ul className="list-disc pl-5">
            {(by.get(String(s.id)) ?? []).slice(0, 12).map((p) => (
              <li key={String(p.id)}>{p.name} – ৳{Number(p.price).toLocaleString("en-US")}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
