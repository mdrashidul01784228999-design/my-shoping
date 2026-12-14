"use client";

import { useEffect, useState } from "react";
import { UI_FONTS, UI_THEMES, useUi, type TextSize } from "./UiSettings";

function Switch({ on, onChange, icon, label, sub }: { on: boolean; onChange: (v: boolean) => void; icon: string; label: string; sub: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="set-row">
      <span className="set-ic">{icon}</span>
      <span className="flex-1 text-left"><b className="block text-sm">{label}</b><span className="muted text-xs">{sub}</span></span>
      <span className={`set-switch ${on ? "on" : ""}`}><i /></span>
    </button>
  );
}

function Seg<T extends string>({ label, value, opts, onPick }: { label: string; value: T; opts: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${opts.length}, minmax(0, 1fr))` }}>
      {opts.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={value === k} className={value === k ? "on" : ""} onClick={() => onPick(k)}>{l}</button>)}
    </div>
  );
}

const SIZES: [TextSize, string][] = [["sm", "ছোট"], ["md", "মাঝারি"], ["lg", "বড়"]];

/** অ্যাপ-স্টাইল সেটিংস: লাইভ প্রিভিউ, থিম ক্যারোসেল, অক্ষরের আকার, ইফেক্ট ও অটো-লোড সুইচ */
export default function SettingsPanel({ embedded = false }: { embedded?: boolean }) {
  const { ui, set, reset } = useUi();
  const cur = UI_THEMES.find((t) => t.id === ui.theme) ?? UI_THEMES[0];

  // "অ্যাপ ইনস্টল করুন" (Android/Chrome) — iOS এ ব্রাউজারের শেয়ার মেনু থেকে করতে হয়
  const [installEv, setInstallEv] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setInstallEv(e); };
    const done = () => { setInstalled(true); setInstallEv(null); };
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    window.addEventListener("beforeinstallprompt", on); window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);
  const install = async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch { /* ignore */ } setInstallEv(null); };

  return (
    <div className={`mx-auto space-y-6 ${embedded ? "" : "max-w-2xl"}`}>
      {!embedded && <div>
        <h1 className="text-3xl font-extrabold">⚙️ <span className="gold-text">সেটিংস</span></h1>
        <p className="muted mt-1 text-sm">নিজের মতো সাজিয়ে নিন — পরিবর্তন সাথে সাথে দেখা যাবে, এই ফোনে মনে থাকবে।</p>
      </div>}

      {/* লাইভ প্রিভিউ */}
      <section className="set-hero t3d" aria-label="থিমের প্রিভিউ">
        <div className="mock">
          <div className="mock-bar"><b className="gold-text">My</b> <b className="grad-text">Shopings</b><span className="mock-dot" /></div>
          <div className="mock-chips"><span className="on">✨ সব</span><span>👕 ফ্যাশন</span><span>📱 গ্যাজেট</span></div>
          <div className="mock-grid">
            {[0, 1].map((i) => (
              <div key={i} className="mock-card"><div className="mock-img" /><i /><b className="gold-text">৳{i ? "১,২৯৯" : "৮৯৯"}</b></div>
            ))}
          </div>
          <div className="mock-dock"><span /><span /><em /><span /><span /></div>
        </div>
        <div className="set-hero-txt">
          <p className="muted text-xs">বর্তমান থিম</p>
          <h2 className="text-xl font-extrabold">{cur.name}</h2>
          <p className="muted text-xs">{cur.sub}</p>
        </div>
      </section>

      {/* থিম ক্যারোসেল */}
      <section>
        <h2 className="set-h">🎨 থিম বেছে নিন</h2>
        <div className="theme-scroll">
          {UI_THEMES.map((t) => (
            <button key={t.id} type="button" aria-pressed={ui.theme === t.id} onClick={() => set({ theme: t.id })} className={`theme-tile ${ui.theme === t.id ? "on" : ""}`}>
              <span className="theme-sw" style={{ background: `linear-gradient(135deg, ${t.sw[0]} 0%, ${t.sw[1]} 55%, ${t.sw[2]} 100%)` }}>
                {ui.theme === t.id && <em>✓</em>}
              </span>
              <b className="mt-2 block text-sm">{t.name}</b>
              <span className="muted block text-[11px]">{t.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {/* অক্ষরের আকার */}
      <section>
        <h2 className="set-h">🔤 অক্ষরের আকার</h2>
        <div className="seg" role="radiogroup" aria-label="অক্ষরের আকার">
          {SIZES.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={ui.text === k} className={ui.text === k ? "on" : ""} onClick={() => set({ text: k })}><span style={{ fontSize: k === "sm" ? 13 : k === "md" ? 16 : 19 }}>অ</span> {l}</button>)}
        </div>
      </section>

      {/* ফন্ট */}
      <section>
        <h2 className="set-h">🅰️ ফন্ট বেছে নিন</h2>
        <div className="font-list" role="radiogroup" aria-label="ফন্ট">
          {UI_FONTS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={(ui.font || "noto") === f.id} onClick={() => set({ font: f.id })} className={`font-tile ${(ui.font || "noto") === f.id ? "on" : ""}`}>
              <span className="font-pv" style={{ fontFamily: f.stack }}>আমার শপিং Aa</span>
              <b className="block text-sm">{f.name}</b>
              <span className="muted block text-[11px]">{f.sub}</span>
              {(ui.font || "noto") === f.id && <em className="font-ck">✓</em>}
            </button>
          ))}
        </div>
      </section>

      {/* লেআউট */}
      <section>
        <h2 className="set-h">📐 লেআউট ও চেহারা</h2>
        <div className="card space-y-4 p-4">
          <div><p className="mb-2 text-sm font-bold">মোবাইলে পণ্যের কলাম</p><Seg label="পণ্যের কলাম" value={ui.grid} opts={[["2", "▦ ২ কলাম"], ["1", "▤ ১ কলাম (বড় ছবি)"]]} onPick={(v) => set({ grid: v })} /></div>
          <div><p className="mb-2 text-sm font-bold">ফাঁকা জায়গা</p><Seg label="ঘনত্ব" value={ui.density} opts={[["cozy", "আরামদায়ক"], ["compact", "কম্প্যাক্ট"]]} onPick={(v) => set({ density: v })} /></div>
          <div><p className="mb-2 text-sm font-bold">কোণের ধরন</p><Seg label="কোণ" value={ui.corners} opts={[["round", "◖ গোল"], ["sharp", "▢ সোজা"]]} onPick={(v) => set({ corners: v })} /></div>
        </div>
      </section>

      <section>
        <h2 className="set-h">✦ ইফেক্ট ও ব্যবহার</h2>
        <div className="card p-1.5">
          <Switch on={ui.autoload} onChange={(v) => set({ autoload: v })} icon="♾️" label="অটো-স্ক্রল লোড" sub="নিচে স্ক্রল করলেই নিজে নিজে আরও পণ্য আসবে" />
          <Switch on={ui.fx3d} onChange={(v) => set({ fx3d: v })} icon="🧊" label="থ্রিডি ইফেক্ট" sub="কার্ট হেলে পড়া, গভীরতা ও ভাসমান ছায়া" />
          <Switch on={ui.motion} onChange={(v) => set({ motion: v })} icon="🎞️" label="মোশন / অ্যানিমেশন" sub="পেজ ট্রানজিশন, ভাসমান আভা, স্ক্রলে ভেসে আসা" />
          <Switch on={ui.nav} onChange={(v) => set({ nav: v })} icon="🧭" label="নিচের ট্যাব বার" sub="ফোনে নিচের হোম/পণ্য/কার্ট মেনু দেখানো বা লুকানো" />
          <Switch on={ui.haptics} onChange={(v) => set({ haptics: v })} icon="📳" label="ট্যাপে ভাইব্রেশন" sub="বাটন ও ট্যাব চাপলে হালকা ভাইব্রেট (ফোনে)" />
        </div>
      </section>

      <section className="card p-4">
        <h2 className="mb-1 font-bold">📱 ফোনে অ্যাপের মতো ব্যবহার</h2>
        <p className="muted text-sm">ব্রাউজারের মেনু (⋮ / শেয়ার) থেকে <b className="text-[var(--gold)]">“Add to Home screen”</b> দিন — ফুল-স্ক্রিন অ্যাপের মতো খুলবে।</p>
        {installed ? <p className="mt-3 text-sm">✅ অ্যাপ হিসেবে চালু আছে</p>
          : installEv ? <button type="button" className="btn btn-gold press mt-3 w-full" onClick={install}>⬇️ অ্যাপ ইনস্টল করুন</button> : null}
      </section>

      <button type="button" className="btn btn-ghost w-full" onClick={reset}>↺ ডিফল্টে ফিরুন</button>
    </div>
  );
}
