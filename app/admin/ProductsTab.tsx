"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, del, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { PRODUCT_STATUS, tk } from "@/lib/format";
import { condLabel, fallbackImg, imgList } from "@/lib/product";
import ProductForm, { type AdminProduct } from "./ProductForm";

/** অ্যাডমিন তালিকার ছবি: ক্লিক করলে বড় করে খোলে; একাধিক ছবি থাকলে +N দেখায়; লিংক ভাঙা হলে রঙিন ব্লক */
function Thumb({ p }: { p: AdminProduct }) {
  const list = imgList(p);
  return (
    <a href={list[0]} target="_blank" rel="noopener noreferrer" className="relative block h-12 w-14 shrink-0 overflow-hidden rounded-md bg-black/30" title="বড় করে দেখুন">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={list[0]} alt={p.name} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = fallbackImg({ name: "ছবি নেই", color: "#7f1d1d" }); }} />
      {list.length > 1 && <span className="absolute bottom-0 right-0 rounded-tl-md bg-black/75 px-1 text-[10px] font-bold">+{list.length - 1}</span>}
    </a>
  );
}

export default function ProductsTab() {
  const [list, setList] = useState<AdminProduct[]>([]);
  const [form, setForm] = useState<{ edit: AdminProduct | null } | null>(null);
  const [q, setQ] = useState("");
  const [cond, setCond] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [sort, setSort] = useState("new");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try { setList((await api("/admin/products")).products); } catch (e) { setMsg((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok = "সেভ হয়েছে") => { setMsg(""); try { await fn(); await load(); toast.success(ok); } catch (e) { setMsg("❌ " + (e as Error).message); } };

  const shown = useMemo(() => {
    const r = list.filter((p) => (!cond || p.condition === cond) && (!onlyPending || p.status === "pending") && (!q || `${p.name} ${p.id} ${p.seller.id}`.toLowerCase().includes(q.toLowerCase())));
    if (sort === "low") r.sort((a, b) => a.price - b.price);
    if (sort === "high") r.sort((a, b) => b.price - a.price);
    return r;
  }, [list, q, cond, sort]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">পণ্য ব্যবস্থাপনা</h1>
        <button className="btn btn-gold" onClick={() => { setForm({ edit: null }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>➕ নতুন পণ্য আপলোড</button>
      </div>

      {form && <div className="mt-4"><ProductForm edit={form.edit} onCancel={() => setForm(null)} onSaved={() => { setForm(null); toast.success("পণ্য সেভ হয়েছে"); load(); }} /></div>}
      {msg && <p className={`mt-3 text-sm ${msg.startsWith("✅") ? "text-[var(--green)]" : "text-[var(--red)]"}`}>{msg}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input className="input !w-full sm:!w-64" placeholder="নাম / আইডি দিয়ে খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} />
        {[["", "সব"], ["new", "নতুন"], ["old", "পুরনো"]].map(([k, l]) => <button key={k} onClick={() => setCond(k)} className={`chip ${cond === k ? "chip-on" : ""}`}>{l}</button>)}
        <button onClick={() => setOnlyPending((v) => !v)} className={`chip ${onlyPending ? "chip-on" : ""}`}>⏳ অনুমোদনের অপেক্ষায় ({list.filter((p) => p.status === "pending").length})</button>
        <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="new">নতুন আগে</option><option value="low">কম দাম আগে</option><option value="high">বেশি দাম আগে</option>
        </select>
        <span className="muted text-xs">{shown.length}টি</span>
      </div>

      <div className="card table-wrap mt-3 p-2">
        <table className="tbl"><thead><tr><th>পণ্য</th><th>ক্যাটাগরি</th><th>অবস্থা</th><th>দাম</th><th>স্টক</th><th>ক্যাশব্যাক</th><th>আপলোডকারী</th><th>অবস্থা</th><th>দৃশ্যমান</th><th /></tr></thead><tbody>
          {shown.map((p) => (
            <tr key={p.id} className={p.is_active === false ? "opacity-50" : ""}>
              <td><div className="flex items-center gap-2">
                <Thumb p={p} />
                <div className="min-w-0"><div className="font-semibold">{p.name}</div><div className="muted text-xs">{p.shopId}</div>
                  {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer nofollow" className="block max-w-48 truncate text-xs text-[var(--gold)] hover:underline" title={p.link}>🔗 লিংক</a>}</div></div></td>
              <td className="muted">{p.category ? `${p.category.icon ?? ""} ${p.category.name}` : "—"}</td>
              <td><span className={`badge ${p.condition === "old" ? "b-amber" : "b-blue"}`}>{condLabel(p.condition)}</span></td>
              <td>{tk(p.price)}</td>
              <td className={p.stock <= 0 ? "text-[var(--red)]" : ""}>{p.stock}</td>
              <td className="text-[var(--green)]">{tk(p.reward)}</td>
              <td>{p.seller.id === "ADMIN" ? <span className="badge b-gray">অ্যাডমিন</span> : <><span className="badge b-violet">{p.seller.id}</span><div className="text-xs">{p.seller.name}</div></>}</td>
              <td>{p.status && p.status !== "approved" ? (
                <div className="flex flex-col gap-1">
                  <span className={`badge ${PRODUCT_STATUS[p.status]?.cls}`}>{PRODUCT_STATUS[p.status]?.label}</span>
                  <div className="flex gap-1">
                    <button className="btn btn-gold btn-sm" onClick={() => act(() => put(`/admin/products/${p.id}`, { status: "approved" }), "পণ্য অনুমোদিত — এখন লাইভ")}>✓ অনুমোদন</button>
                    {p.status === "pending" && <button className="btn btn-danger btn-sm" onClick={() => act(() => put(`/admin/products/${p.id}`, { status: "rejected" }), "পণ্য বাতিল করা হয়েছে")}>✕</button>}
                  </div>
                </div>
              ) : <span className="badge b-green">অনুমোদিত</span>}</td>
              <td><button className={`badge ${p.is_active === false ? "b-gray" : "b-green"}`} onClick={() => act(() => put(`/products/${p.id}`, { is_active: p.is_active === false }), p.is_active === false ? "পণ্য এখন লাইভ" : "পণ্য লুকানো হয়েছে")}>{p.is_active === false ? "লুকানো" : "লাইভ"}</button></td>
              <td className="whitespace-nowrap">
                <button className="btn btn-ghost btn-sm mr-1" onClick={() => { setForm({ edit: p }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>সম্পাদনা</button>
                <button className="btn btn-danger btn-sm" onClick={() => confirm("পণ্যটি স্থায়ীভাবে মুছবেন?") && act(() => del(`/products/${p.id}`), "পণ্য মুছে ফেলা হয়েছে")}>মুছুন</button>
              </td>
            </tr>
          ))}
        </tbody></table>
        {!shown.length && <p className="muted p-4 text-sm">কোনো পণ্য নেই।</p>}
      </div>
    </div>
  );
}
