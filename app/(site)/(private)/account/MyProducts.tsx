"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del, put } from "@/lib/client";
import Link from "next/link";
import { BrandMark } from "@/components/BrandGrid";
import { toast } from "@/lib/toast";
import { fdate, ORDER_STATUS, PRODUCT_STATUS, tk } from "@/lib/format";
import { digitalLabel, fallbackImg, imgList } from "@/lib/product";
import ProductForm, { SELLER_PROFIT, type AdminProduct } from "@/app/admin/ProductForm";
import { copyText, SHARE_PROFIT } from "@/components/ShareBox";
import { useAuth } from "@/components/Providers";
import LandingEditor, { LANDING_STATUS, type Landing } from "./LandingEditor";

type Sale = { kind: "seller" | "share"; name: string; qty: number; price: number; profit: number; order_no: string; status: string; date: string };

/** ইউজারের নিজের পণ্য আপলোড (মোবাইল + পিসি), শেয়ার লিংক ও প্রফিটের হিসাব */
export default function MyProducts() {
  const { user } = useAuth();
  const [list, setList] = useState<AdminProduct[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [form, setForm] = useState<{ edit: AdminProduct | null } | null>(null);
  const [filter, setFilter] = useState<"all" | "live" | "pending" | "hidden">("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [landings, setLandings] = useState<Record<string, Landing>>({});
  const [lpOpen, setLpOpen] = useState(""); // কোন পণ্যের ল্যান্ডিং এডিটর খোলা

  const load = useCallback(async () => {
    try {
      const [p, s, l] = await Promise.all([api("/my/products", { silent: true }), api("/my/sales", { silent: true }), api("/my/landings", { silent: true }).catch((e) => { toast.error("ল্যান্ডিং তালিকা আনা যায়নি: " + (e as Error).message); return { landings: [] }; })]);
      setList(p.products); setSales(s.sales);
      setLandings(Object.fromEntries((l.landings as Landing[]).map((x) => [x.product, x])));
    } catch { /* লগইন না থাকলে অ্যাকাউন্ট পেজই দেখায় না */ }
  }, []);
  useEffect(() => { load(); }, [load]);

  const share = async (p: AdminProduct) => {
    const url = `${window.location.origin}/products/${p.id}${user ? `?ref=${user.id}` : ""}`;
    if (typeof navigator.share === "function") { try { await navigator.share({ title: p.name, url }); return; } catch { /* বাতিল হলে কপি */ } }
    (await copyText(url)) ? toast.success("শেয়ার লিংক কপি হয়েছে") : toast.error("কপি করা যায়নি");
  };

  /** পণ্যের অবস্থা: লুকানো > অনুমোদিত > অপেক্ষমাণ/বাতিল */
  const bucket = (p: AdminProduct) => (p.is_active === false ? "hidden" : p.status === "approved" ? "live" : "pending");
  const counts = { all: list.length, live: list.filter((p) => bucket(p) === "live").length, pending: list.filter((p) => bucket(p) === "pending").length, hidden: list.filter((p) => bucket(p) === "hidden").length };
  const shown = list.filter((p) => (filter === "all" || bucket(p) === filter) && (!q.trim() || `${p.name} ${p.brand?.name ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));

  const toggleHide = async (p: AdminProduct) => {
    setBusy(p.id);
    try { await put(`/my/products/${p.id}/visibility`, { hidden: p.is_active !== false }); toast.success(p.is_active === false ? "পণ্য আবার দেখানো হচ্ছে" : "পণ্য লুকানো হয়েছে"); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(""); }
  };
  const saveStock = async (p: AdminProduct, v: string) => {
    const n = Math.trunc(Number(v));
    if (!Number.isFinite(n) || n < 0 || n === p.stock) return;
    setBusy(p.id);
    try { await put(`/my/products/${p.id}`, { stock: n }); toast.success("স্টক আপডেট হয়েছে"); await load(); } catch { /* টোস্ট */ } finally { setBusy(""); }
  };

  const earned = sales.filter((s) => s.status === "completed").reduce((a, s) => a + s.profit, 0);
  const pending = sales.filter((s) => ["pending", "confirmed", "shipped"].includes(s.status)).reduce((a, s) => a + s.profit, 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="muted text-xs">পণ্য আপলোডে প্রফিট</p><p className="mt-1 text-xl font-extrabold">{tk(SELLER_PROFIT)} <span className="muted text-xs font-normal">/ পিস</span></p></div>
        <div className="card p-4"><p className="muted text-xs">শেয়ার লিংকে প্রফিট</p><p className="mt-1 text-xl font-extrabold">{tk(SHARE_PROFIT)} <span className="muted text-xs font-normal">/ পিস</span></p></div>
        <div className="card p-4"><p className="muted text-xs">প্রফিট (জমা / অপেক্ষমাণ)</p><p className="mt-1 text-xl font-extrabold"><span className="text-[var(--green)]">{tk(earned)}</span> <span className="muted text-sm font-normal">/ {tk(pending)}</span></p></div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["all", "📦 মোট পণ্য", "#8b5cf6"], ["live", "✅ লাইভ", "#22c993"], ["pending", "⏳ অপেক্ষমাণ", "#f59e0b"], ["hidden", "🙈 লুকানো", "#64748b"]] as const).map(([k, l, c]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} aria-pressed={filter === k} className="card p-3 text-left transition hover:-translate-y-0.5" style={{ borderColor: filter === k ? c : undefined, background: `linear-gradient(135deg, ${c}22, transparent)` }}>
            <p className="muted text-xs">{l}</p><p className="mt-0.5 text-2xl font-extrabold" style={{ color: c }}>{counts[k].toLocaleString("bn-BD")}</p>
          </button>
        ))}
      </div>

      {form ? (
        <ProductForm mode="user" edit={form.edit} onCancel={() => setForm(null)} onSaved={() => { setForm(null); toast.success("পণ্য জমা হয়েছে — অ্যাডমিন অনুমোদন করলে লাইভ হবে"); load(); }} />
      ) : (
        <button className="btn btn-gold w-full sm:w-auto" onClick={() => setForm({ edit: null })}>➕ নতুন পণ্য আপলোড করুন</button>
      )}

      {list.length > 3 && <input className="input" type="search" placeholder="🔎 আমার পণ্য খুঁজুন (নাম/ব্র্যান্ড)…" value={q} onChange={(e) => setQ(e.target.value)} />}

      <div className="space-y-3">
        {shown.length ? shown.map((p) => {
          const img = imgList(p)[0];
          return (
            <div key={p.id} className="card flex flex-wrap items-center gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt={p.name} className="h-16 w-20 rounded-lg object-cover" onError={(e) => { (e.target as HTMLImageElement).src = fallbackImg({ name: "ছবি নেই", color: "#7f1d1d" }); }} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 font-semibold">{p.name}</p>
                <p className="muted flex flex-wrap items-center gap-x-2 text-xs">
                  {p.brand && <span className="inline-flex items-center gap-1"><BrandMark b={{ name: p.brand.name, color: undefined }} size={16} />{p.brand.name}</span>}
                  {p.specs?.find((x) => x.label.includes("মডেল")) && <span>মডেল: {p.specs.find((x) => x.label.includes("মডেল"))!.value}</span>}
                  <span>{p.product_type === "digital" ? `💾 ${digitalLabel(p.digital_kind ?? "other")}` : "📦 ভৌত পণ্য"}</span>
                </p>
                <p className="mt-0.5 text-sm font-bold">{tk(p.price)}{p.old_price ? <s className="muted ml-1.5 text-xs font-normal">{tk(p.old_price)}</s> : null}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className={`badge ${PRODUCT_STATUS[p.status ?? "pending"]?.cls}`}>{PRODUCT_STATUS[p.status ?? "pending"]?.label}</span>
                  {p.is_active === false && <span className="badge b-gray">🙈 লুকানো</span>}
                  {p.product_type !== "digital" && (
                    <label className="muted flex items-center gap-1 text-xs">স্টক
                      <input key={`${p.id}-${p.stock}`} className="input !h-7 !w-16 !px-2 !py-0 text-center" type="number" min={0} defaultValue={p.stock} disabled={busy === p.id} onBlur={(e) => saveStock(p, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label={`${p.name} এর স্টক`} />
                    </label>
                  )}
                  {p.product_type !== "digital" && p.stock === 0 && <span className="badge b-red">স্টক শেষ</span>}
                </div>
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                {p.status === "approved" && <Link href={`/products/${p.id}`} target="_blank" className="btn btn-ghost btn-sm">👁️ দেখুন</Link>}
                {p.status === "approved" && <button className="btn btn-sm" onClick={() => share(p)}>🔗 শেয়ার</button>}
                <button className="btn btn-sm" style={{ background: "linear-gradient(135deg,#8b5cf6,#1d9bf0)", color: "#fff" }} onClick={() => setLpOpen(lpOpen === p.id ? "" : p.id)}>🚀 ল্যান্ডিং{landings[p.id] ? ` · ${landings[p.id].status === "approved" && landings[p.id].live === false ? "⚠️" : LANDING_STATUS[landings[p.id].status].label.split(" ")[0]}` : ""}</button>
                <button className="btn btn-ghost btn-sm" disabled={busy === p.id} onClick={() => toggleHide(p)}>{p.is_active === false ? "👁️ দেখান" : "🙈 লুকান"}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setForm({ edit: p }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>সম্পাদনা</button>
                <button className="btn btn-danger btn-sm" onClick={async () => { if (!confirm("পণ্যটি মুছবেন?")) return; try { await del(`/my/products/${p.id}`); toast.success("মুছে ফেলা হয়েছে"); load(); } catch { /* টোস্টে দেখানো হয়েছে */ } }}>মুছুন</button>
              </div>
              {lpOpen === p.id && <LandingEditor key={`${p.id}-${landings[p.id]?.status}`} slug={p.id} productName={p.name} landing={landings[p.id]} onDone={() => { setLpOpen(""); load(); }} />}
            </div>
          );
        }) : <p className="muted text-sm">{list.length ? "এই ফিল্টারে কোনো পণ্য নেই।" : "আপনি এখনও কোনো পণ্য আপলোড করেননি — উপরের বাটনে চাপ দিন।"}</p>}
      </div>

      <div className="card p-4">
        <h2 className="font-bold">বিক্রি ও প্রফিটের হিসাব</h2>
        <div className="table-wrap mt-3">
          {sales.length ? (
            <table className="tbl"><thead><tr><th>তারিখ</th><th>ধরন</th><th>পণ্য</th><th>পিস</th><th>প্রফিট</th><th>অবস্থা</th></tr></thead><tbody>
              {sales.map((s, k) => (
                <tr key={k}><td className="whitespace-nowrap">{fdate(s.date)}</td><td>{s.kind === "share" ? "🔗 শেয়ার" : "📦 আমার পণ্য"}</td><td>{s.name}</td><td>{s.qty}</td>
                  <td className="font-bold text-[var(--green)]">{tk(s.profit)}</td><td><span className={`badge ${ORDER_STATUS[s.status]?.cls}`}>{ORDER_STATUS[s.status]?.label}</span></td></tr>
              ))}
            </tbody></table>
          ) : <p className="muted text-sm">এখনও কোনো বিক্রি নেই। পণ্যের লিংক শেয়ার করুন!</p>}
        </div>
      </div>
    </div>
  );
}
