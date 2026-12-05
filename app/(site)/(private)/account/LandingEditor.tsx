"use client";

import { useState } from "react";
import CopyLink from "@/components/CopyLink";
import { useAuth } from "@/components/Providers";
import { del, getToken, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { DESIGN_OPTIONS, SHAPES, THEMES, cleanDesign, resolveDesign, resolveShape, resolveTheme } from "@/lib/landingThemes";

export type Landing = {
  id: number; product: string; status: "pending" | "approved" | "rejected" | "disabled"; reject_reason?: string | null;
  headline?: string | null; subheadline?: string | null; cta_text?: string | null; whatsapp?: string | null; color?: string | null;
  features: string[]; views: number; orders?: number; live?: boolean;
  theme?: string | null; shape?: string | null; offer_title?: string | null; offer_ends_at?: string | null; design?: Record<string, string | boolean> | null;
};

export const LANDING_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "⏳ অ্যাডমিনের অনুমোদনের অপেক্ষায়", cls: "b-amber" }, approved: { label: "✅ চালু", cls: "b-green" },
  rejected: { label: "❌ বাতিল", cls: "b-red" }, disabled: { label: "🚫 অ্যাডমিন বন্ধ করেছে", cls: "b-gray" },
};
const toLocal = (iso?: string | null) => {
  if (!iso) return ""; const d = new Date(iso); if (isNaN(+d)) return ""; const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const COLORS = ["#8b5cf6", "#1d9bf0", "#22c993", "#f59e0b", "#ef4444", "#ec4899", "#14b8a6", "#64748b"];

/** পণ্যের ল্যান্ডিং পেজ: রিকোয়েস্ট পাঠানো / সম্পাদনা; অনুমোদিত হলে শেয়ার লিংক */
export default function LandingEditor({ slug, productName, landing, onDone }: { slug: string; productName: string; landing?: Landing; onDone: () => void }) {
  const [f, setF] = useState({
    headline: landing?.headline ?? "", subheadline: landing?.subheadline ?? "", cta_text: landing?.cta_text ?? "অর্ডার করুন",
    whatsapp: landing?.whatsapp ?? "", color: landing?.color ?? COLORS[0], features: (landing?.features ?? []).join("\n"),
    theme: landing ? landing.theme ?? "" : "neon", shape: landing?.shape ?? "", offer_title: landing?.offer_title ?? "", offer_ends_at: toLocal(landing?.offer_ends_at), design: resolveDesign(landing?.design),
  });
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: Exclude<keyof typeof f, "design">) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const st = landing ? LANDING_STATUS[landing.status] : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!getToken()) return setErr("লগইন সেশন নেই — আগে লগইন করুন, তারপর ল্যান্ডিং পেজ বানান");
    setBusy(true);
    try {
      const res = await post<Landing>(`/my/products/${slug}/landing`, {
        headline: f.headline.trim() || null, subheadline: f.subheadline.trim() || null, cta_text: f.cta_text.trim() || null,
        whatsapp: f.whatsapp.trim() || null, color: f.color, features: f.features.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 6),
        theme: f.theme || null, shape: f.shape || null, offer_title: f.offer_title.trim() || null,
        offer_ends_at: f.offer_ends_at ? new Date(f.offer_ends_at).toISOString() : null,
        design: cleanDesign(f.design),
      });
      toast.success(res?.status === "pending" ? "পাঠানো হয়েছে — অ্যাডমিন অনুমোদন দিলে লিংক চালু হবে" : landing ? "ল্যান্ডিং পেজ আপডেট হয়েছে" : "রিকোয়েস্ট পাঠানো হয়েছে — অ্যাডমিন অনুমোদন দিলে লিংক চালু হবে");
      onDone();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm("ল্যান্ডিং পেজ মুছে ফেলবেন? (পণ্য থাকবে)")) return;
    try { await del(`/my/products/${slug}/landing`); toast.success("ল্যান্ডিং পেজ মুছে গেছে"); onDone(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  return (
    <form onSubmit={submit} className="mt-3 w-full space-y-3 rounded-2xl border border-white/10 p-4" style={{ background: "linear-gradient(135deg, rgba(139,92,246,.10), rgba(29,155,240,.06))" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold">🚀 ল্যান্ডিং পেজ — {productName}</h3>
        {st && <span className={`badge ${st.cls}`}>{st.label}</span>}
      </div>
      {landing?.status === "disabled" && <p className="rounded-xl bg-amber-500/10 p-2.5 text-sm text-amber-300">{landing.reject_reason ? `কারণ: ${landing.reject_reason} — ` : ""}এই পেজ অ্যাডমিন বন্ধ করেছে; অ্যাডমিন না খুললে চালু হবে না।</p>}
      {landing?.status === "rejected" && landing.reject_reason && <p className="rounded-xl bg-red-500/10 p-2.5 text-sm text-red-300">কারণ: {landing.reject_reason} — ঠিক করে আবার পাঠান।</p>}
      {landing?.status === "approved" && landing.live === false && (
        <p className="rounded-xl bg-amber-500/10 p-2.5 text-sm text-amber-300">⚠️ অ্যাডমিন পেজ অনুমোদন দিয়েছে, কিন্তু পণ্যটি এখনো অনুমোদিত/চালু নেই (অপেক্ষমাণ, লুকানো বা বন্ধ) — তাই পেজ দেখা যাচ্ছে না। পণ্য অনুমোদিত ও &quot;দেখান&quot; অবস্থায় থাকলেই লিংক চালু হবে।</p>
      )}
      {landing?.status === "approved" && landing.live !== false && (
        <div>
          <CopyLink path={user ? `/store/${user.id}/${landing.product}` : `/lp/${landing.product}`} name={productName} />
          <p className="muted mt-1 text-xs">👁️ {landing.views.toLocaleString("bn-BD")} ভিজিট · 🛒 {(landing.orders ?? 0).toLocaleString("bn-BD")} অর্ডার — এই লিংক শেয়ার করুন, অর্ডার "🏪 আমার স্টোর" ট্যাবে আসবে।</p>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2"><label className="label">বড় শিরোনাম (Headline)</label><input className="input" maxLength={160} value={f.headline} onChange={set("headline")} placeholder="যেমন: ১ বছরের ওয়ারেন্টিসহ আসল Samsung A55" /></div>
        <div className="md:col-span-2"><label className="label">ছোট লাইন</label><input className="input" maxLength={255} value={f.subheadline} onChange={set("subheadline")} placeholder="সারা দেশে ক্যাশ অন ডেলিভারি" /></div>
        <div><label className="label">অর্ডার বাটনের লেখা</label><input className="input" maxLength={40} value={f.cta_text} onChange={set("cta_text")} /></div>
        <div><label className="label">WhatsApp নম্বর (ঐচ্ছিক)</label><input className="input" type="tel" inputMode="numeric" maxLength={14} value={f.whatsapp} onChange={set("whatsapp")} placeholder="01XXXXXXXXX" /></div>
        <div className="md:col-span-2"><label className="label">বিশেষত্ব — প্রতি লাইনে একটি (সর্বোচ্চ ৬টি)</label><textarea className="input min-h-[96px]" value={f.features} onChange={set("features")} placeholder={"অরিজিনাল পণ্য, ১০০% গ্যারান্টি\n৭ দিনের রিপ্লেসমেন্ট\nসারা দেশে ডেলিভারি"} /></div>
        <div className="md:col-span-2">
          <span className="label">🎨 ল্যান্ডিং থিম — ২০টি থেকে বেছে নিন (শেয়ার করলে সবাই এই থিমেই দেখবে)</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4" role="radiogroup" aria-label="ল্যান্ডিং থিম">
            {THEMES.map((t) => (
              <button type="button" key={t.id} role="radio" aria-checked={f.theme === t.id} onClick={() => setF((p) => ({ ...p, theme: t.id }))}
                className="rounded-2xl border-2 p-2 text-left transition hover:-translate-y-0.5" style={{ background: t.base, color: t.text, borderColor: f.theme === t.id ? t.a : "transparent", boxShadow: f.theme === t.id ? `0 0 0 3px ${t.a}55` : undefined }}>
                <span className="block h-9 rounded-xl" style={{ background: `linear-gradient(120deg, ${t.a}, ${t.b}, ${t.c})` }} />
                <span className="mt-1.5 block truncate text-xs font-extrabold">{t.emoji} {t.name}</span>
              </button>
            ))}
            <button type="button" role="radio" aria-checked={f.theme === ""} onClick={() => setF((p) => ({ ...p, theme: "" }))} className={`chip justify-center ${f.theme === "" ? "chip-on" : ""}`}>🎨 ক্লাসিক (নিজের রং)</button>
          </div>
        </div>
        <div className="md:col-span-2">
          <span className="label">🧊 ৩ডি আকৃতি (রঙিন, ঘোরানো যায়)</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="৩ডি আকৃতি">
            <button type="button" role="radio" aria-checked={f.shape === ""} onClick={() => setF((p) => ({ ...p, shape: "" }))} className={`chip ${f.shape === "" ? "chip-on" : ""}`}>✨ থিমের ডিফল্ট</button>
            {SHAPES.map((s) => <button type="button" key={s.id} role="radio" aria-checked={f.shape === s.id} onClick={() => setF((p) => ({ ...p, shape: s.id }))} className={`chip ${f.shape === s.id ? "chip-on" : ""}`}>{s.emoji} {s.name}</button>)}
          </div>
        </div>
        <div className="md:col-span-2 grid gap-3 rounded-2xl border border-white/10 p-3 md:grid-cols-2">
          <div className="md:col-span-2"><span className="label">🎁 অফার ব্যানার (ঐচ্ছিক — রঙিন ব্যানার ও কাউন্টডাউন দেখাবে)</span></div>
          <div><label className="label">অফারের লেখা</label><input className="input" maxLength={80} value={f.offer_title} onChange={set("offer_title")} placeholder="যেমন: ঈদ ধামাকা — আজই কিনলে ফ্রি ডেলিভারি!" /></div>
          <div><label className="label">অফার শেষ হবে (ঐচ্ছিক)</label><input className="input" type="datetime-local" value={f.offer_ends_at} onChange={set("offer_ends_at")} /></div>
          <p className="muted text-xs md:col-span-2">ছাড়ের % নিজে থেকেই পণ্যের আগের দাম ও এখনকার দাম থেকে হিসাব হয়। সময় শেষ হলে ব্যানার নিজে থেকেই সরে যায়। থিম, ৩ডি আকৃতি ও অফারের সময় বদলালে নতুন অনুমোদন লাগে না — শুধু লেখা বদলালে লাগে।</p>
        </div>
        <div className="md:col-span-2 space-y-3 rounded-2xl border border-white/10 p-3">
          <span className="label !mb-0">🧩 আরও ডিজাইন অপশন (সাজসজ্জা — অনুমোদন লাগে না)</span>
          {DESIGN_OPTIONS.map((g) => (
            <div key={g.key}>
              <p className="label">{g.label}</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={g.label}>
                {g.items.map((it) => <button type="button" key={it.id} role="radio" aria-checked={f.design[g.key] === it.id} onClick={() => setF((p) => ({ ...p, design: { ...p.design, [g.key]: it.id } }))} className={`chip ${f.design[g.key] === it.id ? "chip-on" : ""}`}>{it.emoji} {it.name}</button>)}
              </div>
            </div>
          ))}
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.design.confetti} onChange={(e) => setF((p) => ({ ...p, design: { ...p.design, confetti: e.target.checked } }))} /> 🎉 পেজ খুললে রঙিন কনফেত্তি ছুটবে</label>
        </div>
        {f.theme === "" && <div className="md:col-span-2"><span className="label">থিম রং (ক্লাসিক থিমের জন্য)</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="থিম রং">{COLORS.map((c) => <button type="button" key={c} role="radio" aria-checked={f.color === c} aria-label={c} onClick={() => setF((p) => ({ ...p, color: c }))} className="h-8 w-8 rounded-full border-2 transition" style={{ background: c, borderColor: f.color === c ? "#fff" : "transparent", transform: f.color === c ? "scale(1.15)" : undefined }} />)}</div>
        </div>}
      </div>
      <Preview design={f.design} theme={f.theme} color={f.color} shape={f.shape} headline={f.headline} cta={f.cta_text} offer={f.offer_title} />
      {err && <p role="alert" className="text-sm text-[var(--red)]">⚠️ {err}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-gold btn-sm" disabled={busy}>{busy ? "অপেক্ষা করুন…" : !landing ? "🚀 রিকোয়েস্ট পাঠান" : landing.status === "rejected" ? "🔁 আবার পাঠান" : "💾 সেভ করুন"}</button>
        {landing && <button type="button" className="btn btn-danger btn-sm" onClick={remove}>🗑️ ল্যান্ডিং মুছুন</button>}
        {landing?.status === "approved" && landing.live !== false && <a className="btn btn-ghost btn-sm" href={user ? `/store/${user.id}/${landing.product}` : `/lp/${landing.product}`} target="_blank" rel="noreferrer">👁️ পেজ দেখুন</a>}
      </div>
    </form>
  );
}

/** সেভ করার আগেই থিমের মিনি প্রিভিউ (শুধু CSS — ভারী ৩ডি নয়) */
function Preview({ design, theme, color, shape, headline, cta, offer }: { design: ReturnType<typeof resolveDesign>; theme: string; color: string; shape: string; headline: string; cta: string; offer: string }) {
  const t = resolveTheme(theme, color); const sh = resolveShape(shape || null, t); const emoji = SHAPES.find((x) => x.id === sh)?.emoji ?? "💎";
  return (
    <div aria-label="থিম প্রিভিউ" className="overflow-hidden rounded-2xl border" style={{ fontFamily: design.font === "serif" ? "Georgia, serif" : design.font === "mono" ? "ui-monospace, monospace" : design.font === "rounded" ? "ui-rounded, system-ui" : undefined, borderColor: `${t.a}66`, background: `radial-gradient(420px 200px at 10% 0%, ${t.a}40, transparent 70%), radial-gradient(380px 200px at 100% 10%, ${t.b}33, transparent 70%), ${t.base}`, color: t.text }}>
      {offer.trim() && <div className="px-3 py-1 text-center text-xs font-extrabold" style={{ background: `linear-gradient(90deg, ${t.a}, ${t.b}, ${t.c})`, color: t.on }}>🎉 {offer.trim()}</div>}
      <div className="flex items-center gap-3 p-3">
        <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-4xl" style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b}, ${t.c})`, boxShadow: `0 14px 30px -12px ${t.a}` }}>{sh === "off" ? "🖼️" : emoji}</div>
        <div className="min-w-0">
          <p className="text-xs font-bold opacity-70">প্রিভিউ — {t.emoji} {t.name}</p>
          <p className="truncate text-base font-extrabold" style={{ color: t.a }}>{headline.trim() || "আপনার শিরোনাম এখানে"}</p>
          <span className="mt-1 inline-block px-3 py-1 text-xs font-extrabold" style={{ borderRadius: design.btn === "pill" ? 999 : design.btn === "sharp" ? 3 : 12, boxShadow: design.btn === "glow" ? `0 0 16px ${t.a}` : undefined, background: `linear-gradient(135deg, ${t.a}, ${t.b})`, color: t.on }}>🛒 {cta.trim() || "অর্ডার করুন"}</span>
        </div>
      </div>
    </div>
  );
}
