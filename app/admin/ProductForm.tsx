"use client";

import { useEffect, useState } from "react";
import { api, post, put, uploadImage } from "@/lib/client";
import { toast } from "@/lib/toast";
import { fallbackImg, fixUrl, KINDS, type Brand, type Category } from "@/lib/product";
import { BrandMark } from "@/components/BrandGrid";
import { tk } from "@/lib/format";
import { DIGITAL_KIND_OPTIONS, guessPreset, PRESETS, presetOf, splitList, type PresetId } from "@/lib/presets";

export type AdminProduct = {
  id: string; name: string; price: number; reward: number; stock: number; condition: "new" | "old"; kind?: string; color?: string;
  image?: string | null; images?: string[]; link?: string | null; description?: string | null; shopId?: string; category?: { id: string; name: string; icon?: string } | null;
  seller: { id: string; name: string }; is_active?: boolean; status?: string;
  product_type?: string; digital_kind?: string | null; old_price?: number | null; specs?: { label: string; value: string }[];
  preview_url?: string | null; sizes?: string[]; colors?: string[]; delivery_note?: string | null; brand?: { id: string; name: string } | null;
};

const MAX_IMAGES = 10;

const REQUIRE_BRAND_MODEL: string[] = ["mobile", "computer", "cosmetics"];
const empty = { shopId: "", category: "", condition: "new", name: "", price: "", stock: "50", reward: "2", kind: "box", color: "#334155", description: "", link: "" };

export const SELLER_PROFIT = Number(process.env.NEXT_PUBLIC_SELLER_PROFIT ?? 2); // আপলোডারের প্রতি-পিস প্রফিট (ব্যাকএন্ডের SELLER_PROFIT এর সমান রাখুন)

/** ছবিসহ পণ্য আপলোড/সম্পাদনা। mode="admin": সব ফিল্ড (সঙ্গে সঙ্গে লাইভ) · mode="user": ইউজারের আপলোড (অ্যাডমিন অনুমোদনের পর লাইভ, প্রতি পিসে ৳২ প্রফিট) */
export default function ProductForm({ edit, onSaved, onCancel, mode = "admin" }: { edit?: AdminProduct | null; onSaved: () => void; onCancel: () => void; mode?: "admin" | "user" }) {
  const isUser = mode === "user";
  const base = isUser ? "/my/products" : "/products";
  const [shops, setShops] = useState<{ id: string; name: string }[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [f, setF] = useState(empty);
  const [images, setImages] = useState<string[]>([]); // প্রথমটি = কভার ছবি
  const [up, setUp] = useState<string>(""); // আপলোডের অগ্রগতি, যেমন "2/4"
  const [urlIn, setUrlIn] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // পণ্যের ধরন + বিস্তারিত তথ্য (মডেল, RAM, প্রিভিউ লিংক…)
  const [preset, setPreset] = useState<PresetId>("other");
  const [dKind, setDKind] = useState("software"); // ডিজিটাল পণ্যের উপধরন (API: ai_package | mobile_app | website | software | other)
  const [oldPrice, setOldPrice] = useState("");
  const [colorsTxt, setColorsTxt] = useState("");
  const [sizesTxt, setSizesTxt] = useState("");
  const [preview, setPreview] = useState("");
  const [delivery, setDelivery] = useState("");
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brand, setBrand] = useState(""); // ব্র্যান্ডের slug
  const [specVals, setSpecVals] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<{ k: string; v: string }[]>([]);
  const pre = presetOf(preset);
  const digital = pre.digital;

  useEffect(() => {
    api("/shops").then((r) => setShops(r.shops)).catch(() => {});
    api("/categories").then((r) => setCats(r.categories)).catch(() => {});
    api("/brands", { silent: true }).then((r) => setBrands(r.brands)).catch(() => {});
  }, []);
  useEffect(() => {
    setErr("");
    setF(edit ? {
      shopId: edit.shopId ?? "", category: edit.category?.id ?? "", condition: edit.condition ?? "new", name: edit.name, price: String(edit.price),
      stock: String(edit.stock), reward: String(edit.reward), kind: edit.kind ?? "box", color: edit.color ?? "#334155", description: edit.description ?? "", link: edit.link ?? "",
    } : { ...empty });
    setImages(edit ? (edit.images?.length ? edit.images : edit.image ? [edit.image] : []) : []);
    const pid = edit ? guessPreset(edit) : "other";
    const known = new Set(presetOf(pid).specs.map((x) => x.label));
    setPreset(pid);
    setDKind(edit?.digital_kind || "software");
    setOldPrice(edit?.old_price ? String(edit.old_price) : "");
    setColorsTxt((edit?.colors ?? []).join(", ")); setSizesTxt((edit?.sizes ?? []).join(", "));
    setPreview(edit?.preview_url ?? ""); setDelivery(edit?.delivery_note ?? ""); setBrand(edit?.brand?.id ?? "");
    setSpecVals(Object.fromEntries((edit?.specs ?? []).filter((x) => known.has(x.label)).map((x) => [x.label, x.value])));
    setExtra((edit?.specs ?? []).filter((x) => !known.has(x.label)).map((x) => ({ k: x.label, v: x.value })));
  }, [edit]);
  useEffect(() => { if (!edit && shops.length && !f.shopId) setF((p) => ({ ...p, shopId: shops[0].id })); }, [shops, edit, f.shopId]);

  /** ধরন বদলালে: ক্যাটাগরি, 3D মডেল ও অবস্থা নিজে ঠিক হয় (ব্যবহারকারী পরে বদলাতে পারবে) */
  const pickPreset = (id: PresetId) => {
    const np = presetOf(id);
    setPreset(id); setBrand(""); // ধরন বদলালে ব্র্যান্ড আবার বাছতে হবে
    setSpecVals((old) => Object.fromEntries(np.specs.filter((x) => old[x.label]).map((x) => [x.label, old[x.label]]))); // মিলে যাওয়া উত্তর (ব্র্যান্ড, মডেল…) থেকে যায়
    const cat = cats.find((c) => np.cats.includes(c.id))?.id ?? "";
    setF((p) => ({ ...p, category: np.digital ? "" : cat, kind: np.kind, condition: np.digital ? "new" : p.condition }));
  };
  const setSpec = (label: string, v: string) => setSpecVals((p) => ({ ...p, [label]: v }));
  /** এই ধরনের ব্র্যান্ড (মোবাইল → mobile-phones …) */
  const brandCat = ({ mobile: "mobile-phones", computer: "computers", cosmetics: "cosmetics" } as Record<string, string>)[preset];
  const brandOptions = brandCat ? brands.filter((b) => b.categories?.includes(brandCat)) : [];
  const pickBrand = (b: Brand | null) => { setBrand(b?.id ?? ""); if (b && pre.specs.some((x) => x.label === "ব্র্যান্ড")) setSpec("ব্র্যান্ড", b.name); };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  /** একসাথে অনেক ছবি (মোবাইল গ্যালারি/ক্যামেরা বা পিসির ফাইল/ড্র্যাগ) — একটি একটি করে আপলোড */
  const addFiles = async (list: FileList | File[]) => {
    const files = Array.from(list).filter((x) => x.type.startsWith("image/"));
    if (!files.length) return setErr("শুধু ছবি বেছে নিন (JPG / PNG / WebP)");
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return setErr(`সর্বোচ্চ ${MAX_IMAGES}টি ছবি দেওয়া যায়`);
    setErr("");
    const batch = files.slice(0, room);
    const got: string[] = [];
    for (let i = 0; i < batch.length; i++) {
      setUp(`${i + 1}/${batch.length}`);
      try { got.push(await uploadImage(batch[i], isUser ? "/my/upload" : "/admin/upload")); }
      catch (e) { setErr(`"${batch[i].name}" আপলোড হয়নি — ${(e as Error).message}`); }
    }
    setUp("");
    if (got.length) { setImages((p) => [...p, ...got].slice(0, MAX_IMAGES)); toast.success(`${got.length}টি ছবি আপলোড হয়েছে`); }
    if (files.length > room) toast.info(`সর্বোচ্চ ${MAX_IMAGES}টি — বাকিগুলো বাদ গেছে`);
  };

  const addUrl = () => {
    const u = urlIn.trim();
    if (!/^https?:\/\/\S+$/i.test(u)) return setErr("সঠিক ছবির লিংক দিন (https://…)");
    if (images.length >= MAX_IMAGES) return setErr(`সর্বোচ্চ ${MAX_IMAGES}টি ছবি`);
    setErr(""); setImages((p) => (p.includes(u) ? p : [...p, u])); setUrlIn("");
  };
  const makeCover = (i: number) => setImages((p) => [p[i], ...p.filter((_, k) => k !== i)]);
  const removeAt = (i: number) => setImages((p) => p.filter((_, k) => k !== i));

  const price = Number(f.price) || 0, reward = Number(f.reward) || 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!isUser && reward > price) return setErr("ক্যাশব্যাক পণ্যের দামের চেয়ে বেশি হতে পারবে না");
    let link = f.link.trim();
    if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
    if (link && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(link)) return setErr("পণ্যের লিংকটি সঠিক নয় (যেমন https://example.com/item)");
    if (up) return setErr("ছবি আপলোড শেষ হওয়া পর্যন্ত অপেক্ষা করুন");
    if (!images.length) return setErr("কমপক্ষে ১টি পণ্যের ছবি দিন (ছবি ছাড়া পণ্য গুগলে ভালো দেখায় না)");
    if (f.name.trim().length < 2) return setErr("পণ্যের নাম লিখুন");
    // মোবাইল / কম্পিউটার / কসমেটিক্সে ব্র্যান্ড ও মডেল বাধ্যতামূলক (সার্চ ও SEO-র জন্য)
    if (REQUIRE_BRAND_MODEL.includes(preset)) {
      const bn = (specVals["ব্র্যান্ড"] ?? "").trim() || brands.find((b) => b.id === brand)?.name || "";
      if (!bn) return setErr("ব্র্যান্ডের নাম দিন (তালিকা থেকে বাছুন বা \"ব্র্যান্ড\" ঘরে লিখুন)");
      const mk = pre.specs.find((x) => x.label.includes("মডেল"))?.label;
      if (mk && !(specVals[mk] ?? "").trim()) return setErr("মডেলের নাম দিন (যেমন " + (pre.specs.find((x) => x.label === mk)?.ph ?? "Galaxy A55") + ")");
    }
    let pv = preview.trim();
    if (pv && !/^https?:\/\//i.test(pv)) pv = "https://" + pv;
    if (pv && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(pv)) return setErr("প্রিভিউ লিংকটি সঠিক নয় (যেমন https://demo.example.com)");
    const oldP = Number(oldPrice) || 0;
    if (oldP && oldP <= price) return setErr("আগের দাম বর্তমান দামের চেয়ে বেশি হতে হবে (নইলে ঘর ফাঁকা রাখুন)");
    // স্পেসিফিকেশন: প্রিসেটের ঘর + নিজের যোগ করা সারি → { "মডেল": "…" }
    const specs: Record<string, string> = {};
    for (const x of pre.specs) { const v = (specVals[x.label] ?? "").trim(); if (v) specs[x.label] = v; }
    // তালিকা থেকে ব্র্যান্ড বাছা থাকলে স্পেসিফিকেশনেও ব্র্যান্ডের নাম বসে (ঘর ফাঁকা থাকলে)
    const bSel = brands.find((b) => b.id === brand);
    if (bSel && pre.specs.some((x) => x.label === "ব্র্যান্ড") && !specs["ব্র্যান্ড"]) specs["ব্র্যান্ড"] = bSel.name;
    for (const r of extra) { const k = r.k.trim(), v = r.v.trim(); if (k && v) specs[k] = v; }
    setBusy(true);
    const body = {
      shopId: digital ? undefined : f.shopId || undefined, // ডিজিটাল/ফাঁকা হলে ব্যাকএন্ড নিজে দোকান ঠিক করে
      category: f.category || (edit ? null : undefined), condition: digital ? "new" : f.condition, name: f.name, price, stock: digital ? 9999 : Number(f.stock),
      description: f.description || undefined, images, // images[0] = কভার; API নিজে কভার ঠিক করে
      product_type: digital ? "digital" : "physical", digital_kind: digital ? dKind : undefined,
      brand: brand || (edit ? null : undefined), old_price: oldP || (edit ? null : undefined), specs, preview_url: pv || (edit ? null : undefined),
      sizes: digital ? undefined : splitList(sizesTxt), colors: digital ? undefined : splitList(colorsTxt),
      delivery_note: digital ? delivery.trim() || (edit ? null : undefined) : undefined,
      ...(isUser ? {} : { reward, kind: f.kind, color: f.color }), // ইউজার ক্যাশব্যাক/3D সেটিং বদলাতে পারে না
    };
    try {
      if (edit) await put(`${base}/${edit.id}`, { ...body, description: f.description || null, link: link || null });
      else await post(base, { ...body, link: link || undefined });
      setF({ ...empty, shopId: f.shopId }); setImages([]); onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 md:grid-cols-2">
      <div className="flex items-center justify-between md:col-span-2">
        <h2 className="text-lg font-bold">{edit ? <>✏️ পণ্য <span className="gold-text">সম্পাদনা</span></> : <>➕ নতুন পণ্য <span className="gold-text">আপলোড</span></>}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>✕ বন্ধ</button>
      </div>

      <div className="md:col-span-2">
        <label className="label">কী ধরনের পণ্য আপলোড করবেন?</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label="পণ্যের ধরন">
          {PRESETS.map((x) => (
            <button type="button" key={x.id} role="radio" aria-checked={preset === x.id} onClick={() => pickPreset(x.id)}
              className={`btn btn-sm !h-auto flex-col gap-0.5 !py-2.5 text-center leading-tight ${preset === x.id ? "btn-gold" : "btn-ghost"}`}>
              <span className="text-xl">{x.icon}</span><span className="text-[11px] font-semibold">{x.label}</span>
            </button>
          ))}
        </div>
        <p className="muted mt-1 text-xs">{pre.hint}</p>
      </div>

      <div className="md:col-span-2">
        <label className="label">পণ্যের ছবি ({images.length}/{MAX_IMAGES}) — প্রথম ছবিটি কভার হবে</label>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}
          className={`rounded-xl border-2 border-dashed p-3 transition ${drag ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-white/15"}`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* পিসি + মোবাইল: ফাইল/গ্যালারি থেকে একাধিক ছবি */}
            <label className={`btn btn-sm cursor-pointer ${up ? "pointer-events-none opacity-60" : ""}`}>
              {up ? `আপলোড হচ্ছে… ${up}` : "🖼️ ছবি বেছে নিন (একাধিক)"}
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ""; }} />
            </label>
            {/* মোবাইল: সরাসরি ক্যামেরা */}
            <label className={`btn btn-sm cursor-pointer md:hidden ${up ? "pointer-events-none opacity-60" : ""}`}>
              📷 ক্যামেরা
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ""; }} />
            </label>
            <span className="muted hidden text-xs md:inline">অথবা ছবি এখানে ড্র্যাগ করে ছাড়ুন</span>
          </div>
          <div className="mt-2 flex gap-2">
            <input className="input flex-1" placeholder="অথবা ছবির লিংক (https://…)" value={urlIn} onChange={(e) => setUrlIn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={addUrl}>➕ যোগ</button>
          </div>
          {!!images.length && (
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {images.map((u, i) => (
                <li key={u + i} className={`relative overflow-hidden rounded-xl border ${i === 0 ? "border-[var(--gold)]" : "border-white/10"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fixUrl(u)} alt={`ছবি ${i + 1}`} className="aspect-square w-full object-cover" loading="lazy"
                    onError={(e) => { (e.target as HTMLImageElement).src = fallbackImg({ name: "ছবি নেই", color: "#7f1d1d" }); }} />
                  {i === 0 && <span className="badge b-amber absolute left-1 top-1">কভার</span>}
                  <div className="flex">
                    {i !== 0 && <button type="button" className="flex-1 bg-black/60 py-1.5 text-[11px] hover:bg-black/80" onClick={() => makeCover(i)}>⭐ কভার</button>}
                    <button type="button" className="flex-1 bg-black/60 py-1.5 text-[11px] text-[var(--red)] hover:bg-black/80" onClick={() => removeAt(i)}>✕ মুছুন</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="muted mt-1 text-xs">JPG / PNG / WebP। বড় ছবি (মোবাইলের ফটো) আপলোডের আগে নিজে নিজে ছোট হয়ে যায়।</p>
      </div>

      <div className="md:col-span-2">
        <label className="label">🔗 পণ্যের লিংক (ঐচ্ছিক — যেমন সরবরাহকারীর/আসল পেজের লিংক)</label>
        <input className="input" type="url" inputMode="url" placeholder="https://example.com/product" value={f.link} onChange={set("link")} maxLength={500} />
      </div>

      <div className="md:col-span-2"><label className="label">পণ্যের নাম</label><input className="input" value={f.name} onChange={set("name")} required minLength={2} maxLength={160} /></div>

      <div className={digital ? "hidden" : ""}>
        <label className="label">অবস্থা</label>
        <div className="flex gap-2">
          {([["new", "✨ নতুন"], ["old", "♻️ পুরনো (ব্যবহৃত)"]] as const).map(([k, l]) => (
            <button type="button" key={k} onClick={() => setF({ ...f, condition: k })} className={`btn btn-sm flex-1 ${f.condition === k ? "btn-gold" : "btn-ghost"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div>
        <label className="label">ক্যাটাগরি</label>
        <select className="input" value={f.category} onChange={set("category")}><option value="">(দোকান অনুযায়ী অটো)</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
      </div>

      <div className={digital ? "hidden" : ""}><label className="label">দোকান</label>
        <select className="input" value={f.shopId} onChange={set("shopId")}><option value="">(অটো — ক্যাটাগরি অনুযায়ী)</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div className={digital ? "hidden" : ""}><label className="label">স্টক (পিস)</label><input className="input" type="number" min={0} value={f.stock} onChange={set("stock")} required={!digital} /></div>
      {digital && (
        <div className="md:col-span-2"><label className="label">ডিজিটাল পণ্যের ধরন</label>
          <div className="flex flex-wrap gap-2">{DIGITAL_KIND_OPTIONS.map(([k, l]) => (
            <button type="button" key={k} onClick={() => setDKind(k)} className={`btn btn-sm ${dKind === k ? "btn-gold" : "btn-ghost"}`}>{l}</button>
          ))}</div></div>
      )}

      <div><label className="label">দাম (৳)</label><input className="input" type="number" min={1} step="0.01" value={f.price} onChange={set("price")} required /></div>
      {isUser ? (
        <div className="rounded-xl border border-[var(--green)]/30 bg-[var(--green)]/5 p-3 text-sm">
          💰 প্রতি পিস বিক্রিতে আপনার প্রফিট <b className="text-[var(--green)]">{tk(SELLER_PROFIT)}</b>
          <p className="muted mt-1 text-xs">অ্যাডমিন অনুমোদন করলে পণ্য লাইভ হবে; অর্ডার &quot;সম্পন্ন&quot; হলে প্রফিট ওয়ালেটে জমা হবে।</p>
        </div>
      ) : (
      <div className="rounded-xl border border-[var(--green)]/30 bg-[var(--green)]/5 p-3">
        <label className="label !text-[var(--green)]">ক্রেতার ক্যাশব্যাক (প্রতি পিস, ৳)</label>
        <input className="input" type="number" min={0} step="0.01" value={f.reward} onChange={set("reward")} required />
        <p className="muted mt-1 text-xs">অর্ডার সম্পন্ন হলে ক্রেতা প্রতি পিসে <b>{tk(reward)}</b> পাবে।</p>
      </div>
      )}

      {!isUser && <details className="md:col-span-2 rounded-xl border border-white/10 p-3">
        <summary className="cursor-pointer text-sm font-semibold">⚙️ উন্নত সেটিং — 3D মলের মডেল ও রঙ (ঐচ্ছিক)</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div><label className="label">3D মডেলের ধরন</label>
            <select className="input" value={f.kind} onChange={set("kind")}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label">3D মলের রঙ (ছবি না থাকলে)</label><input className="input !h-11 !p-1" type="color" value={f.color} onChange={set("color")} /></div>
        </div>
      </details>}

      <div><label className="label">আগের দাম (৳) — ঐচ্ছিক, ছাড় দেখাতে</label>
        <input className="input" type="number" inputMode="decimal" min={0} step="0.01" value={oldPrice} onChange={(e) => setOldPrice(e.target.value)} placeholder="বর্তমান দামের চেয়ে বেশি"/>
        {Number(oldPrice) > price && price > 0 && <p className="mt-1 text-xs text-[var(--green)]">ছাড় {Math.round((1 - price / Number(oldPrice)) * 100)}% দেখাবে</p>}
      </div>
      <div><label className="label">{digital ? "🔗 লাইভ প্রিভিউ লিংক (ডেমো/ভিডিও)" : "🔗 ডেমো / ভিডিও লিংক (ঐচ্ছিক)"}</label>
        <input className="input" type="url" inputMode="url" maxLength={500} value={preview} onChange={(e) => setPreview(e.target.value)} placeholder="https://demo.example.com" />
        <p className="muted mt-1 text-xs">পণ্যের পেজে &quot;👁️ লাইভ প্রিভিউ দেখুন&quot; বাটন আসবে।</p>
      </div>

      {!digital && (<>
        <div><label className="label">রং (কমা দিয়ে)</label><input className="input" value={colorsTxt} onChange={(e) => setColorsTxt(e.target.value)} placeholder="কালো, নীল, সাদা" /></div>
        <div><label className="label">সাইজ / ভ্যারিয়েন্ট (কমা দিয়ে)</label><input className="input" value={sizesTxt} onChange={(e) => setSizesTxt(e.target.value)} placeholder="M, L, XL  অথবা  128GB, 256GB" /></div>
      </>)}
      {digital && (
        <div className="md:col-span-2"><label className="label">📩 কেনার পর কীভাবে পাবেন?</label>
          <input className="input" maxLength={500} value={delivery} onChange={(e) => setDelivery(e.target.value)} placeholder="অর্ডারের পর ইমেইল/হোয়াটসঅ্যাপে লিংক ও লাইসেন্স কী পাঠানো হবে" /></div>
      )}

      {brandOptions.length > 0 && (
        <div className="md:col-span-2">
          <label className="label">🏷️ ব্র্যান্ড বেছে নিন</label>
          <ul className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="ব্র্যান্ড">
            {brandOptions.map((b) => (
              <li key={b.id} className="shrink-0">
                <button type="button" role="radio" aria-checked={brand === b.id} onClick={() => pickBrand(brand === b.id ? null : b)}
                  className={`flex w-[76px] flex-col items-center gap-1 rounded-xl border p-2 text-center transition ${brand === b.id ? "border-[var(--gold)] bg-[var(--gold)]/10" : "border-white/10 hover:border-white/30"}`}>
                  <BrandMark b={b} size={40} /><span className="line-clamp-1 w-full text-[11px] font-semibold">{b.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="muted mt-1 text-xs">তালিকায় না থাকলে নিচের &quot;ব্র্যান্ড&quot; ঘরে নিজে লিখুন।</p>
        </div>
      )}

      <fieldset className="rounded-xl border border-white/10 p-3 md:col-span-2">
        <legend className="px-2 text-sm font-semibold">{pre.icon} নাম, মডেল ও স্পেসিফিকেশন</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {pre.specs.map((x) => (
            <div key={x.label}><label className="label">{x.label}{REQUIRE_BRAND_MODEL.includes(preset) && (x.label === "ব্র্যান্ড" || x.label.includes("মডেল")) && <span className="text-[var(--red)]"> *</span>}</label>
              <input className="input" maxLength={120} value={specVals[x.label] ?? ""} onChange={(e) => setSpec(x.label, e.target.value)} placeholder={x.ph} /></div>
          ))}
        </div>
        {extra.map((r, i) => (
          <div key={i} className="mt-2 grid grid-cols-[1fr_1.5fr_auto] gap-2">
            <input className="input" maxLength={40} placeholder="তথ্যের নাম" value={r.k} onChange={(e) => setExtra((p) => p.map((x, k) => (k === i ? { ...x, k: e.target.value } : x)))} />
            <input className="input" maxLength={120} placeholder="মান" value={r.v} onChange={(e) => setExtra((p) => p.map((x, k) => (k === i ? { ...x, v: e.target.value } : x)))} />
            <button type="button" className="btn btn-ghost btn-sm" aria-label="সারি মুছুন" onClick={() => setExtra((p) => p.filter((_, k) => k !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm mt-3" disabled={extra.length + pre.specs.length >= 20} onClick={() => setExtra((p) => [...p, { k: "", v: "" }])}>➕ আরও তথ্য যোগ করুন</button>
      </fieldset>

      <div className="md:col-span-2"><label className="label">বিবরণ</label><textarea className="input" rows={3} maxLength={5000} value={f.description} onChange={set("description")} /></div>

      {err && <p className="rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)] md:col-span-2">{err}</p>}
      <div className="flex gap-2 md:col-span-2"><button className="btn btn-gold" disabled={busy || !!up}>{busy ? "সেভ হচ্ছে…" : edit ? "পরিবর্তন সেভ করুন" : isUser ? "জমা দিন (অনুমোদনের জন্য)" : "পণ্য আপলোড করুন"}</button></div>
    </form>
  );
}
