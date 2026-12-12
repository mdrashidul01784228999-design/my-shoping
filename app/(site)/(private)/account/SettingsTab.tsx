"use client";

import "@/components/mobile-app.css";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import SettingsPanel from "@/components/SettingsPanel";
import Avatar, { VerifiedBadge } from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { api, del, post, put, uploadImage } from "@/lib/client";
import { fdate } from "@/lib/format";
import { toast } from "@/lib/toast";

type Notice = { id: number; type: string; title: string; body: string; link?: string | null; created_at: string; read: boolean };

const Msg = ({ t }: { t: string }) => (t ? <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 p-2.5 text-sm text-[var(--red)]" role="alert">{t}</p> : null);

/** পাসওয়ার্ডের জোর (শুধু দেখানোর জন্য — সার্ভারের নিয়ম আগের মতোই: কমপক্ষে ৬ অক্ষর) */
const strength = (p: string) => {
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
};
const S_LABEL = ["", "দুর্বল", "মোটামুটি", "ভালো", "খুব শক্তিশালী"];
const S_COLOR = ["", "#ef4444", "#f59e0b", "#22c55e", "#06b6d4"];

const SECS = ["info", "photo", "pass", "warn", "look"] as const;
type Sec = (typeof SECS)[number];

const Chev = () => <svg className="fb-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>;

/** সেটিংস: প্রোফাইল ছবি, ভেরিফাই অনুরোধ, নাম/মোবাইল/ইমেইল/ঠিকানা, পাসওয়ার্ড পরিবর্তন */
export default function SettingsTab() {
  const { user, refresh, logout } = useAuth();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const [preview, setPreview] = useState<string | null>(null); // আপলোডের সময় সঙ্গে সঙ্গে নতুন ছবি দেখানো
  const [drag, setDrag] = useState(false);

  // ফেসবুক-স্টাইল: মোবাইলে মেনু-লিস্ট → ট্যাপ করলে ওই পেজ (← ব্যাক সহ); ডেস্কটপে বামে মেনু, ডানে কন্টেন্ট। ব্রাউজারের ব্যাক বাটনও কাজ করে (#info)
  const [sec, setSec] = useState<Sec | null>(null);
  const syncHash = useCallback(() => { const h = window.location.hash.replace("#", ""); setSec((SECS as readonly string[]).includes(h) ? (h as Sec) : null); }, []);
  useEffect(() => { syncHash(); window.addEventListener("hashchange", syncHash); return () => window.removeEventListener("hashchange", syncHash); }, [syncHash]);
  const open = (k: Sec) => { window.location.hash = k; window.scrollTo({ top: 0 }); };
  const back = () => { if (window.history.length > 1) window.history.back(); else { window.history.replaceState(null, "", window.location.pathname + window.location.search); setSec(null); } };

  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", current: "" });
  const [pErr, setPErr] = useState("");
  const [pBusy, setPBusy] = useState(false);

  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [wErr, setWErr] = useState("");
  const [wBusy, setWBusy] = useState(false);
  const [show, setShow] = useState(false);

  // ⚠️ অ্যাডমিনের পাঠানো ওয়ার্নিং — সেটিংস থেকেই দেখা ও "পড়েছি" দেওয়া যায়
  const [warns, setWarns] = useState<Notice[] | null>(null);
  const loadWarns = () => api<{ messages: Notice[] }>("/my/messages", { silent: true }).then((r) => setWarns(r.messages.filter((m) => m.type === "warning"))).catch(() => setWarns([]));
  useEffect(() => { if (user) loadWarns(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const markRead = async (id: number) => {
    try { await post(`/my/messages/${id}/read`, undefined, { silent: true }); setWarns((w) => (w ?? []).map((m) => (m.id === id ? { ...m, read: true } : m))); window.dispatchEvent(new Event("ms-messages")); } catch { /* ignore */ }
  };

  useEffect(() => { if (user) setF((p) => ({ ...p, name: user.name, phone: user.phone ?? "", email: user.email ?? "", address: user.address ?? "" })); }, [user]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  if (!user) return null;

  // মাসে একবার নিয়ম: সার্ভার ঠিক করে দেয় কখন আবার বদলানো যাবে (profile_next_update)
  const lockUntil = user.profile_next_update ? new Date(user.profile_next_update) : null;
  const locked = !!lockUntil && lockUntil.getTime() > Date.now();
  const daysLeft = lockUntil ? Math.max(1, Math.ceil((lockUntil.getTime() - Date.now()) / 86400000)) : 0;
  const unreadWarns = (warns ?? []).filter((m) => !m.read).length;

  const idChanged = (f.phone.trim() || "") !== (user.phone ?? "") || (f.email.trim().toLowerCase() || "") !== (user.email ?? "");
  const st = strength(pw.next);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setPhotoErr("ছবি JPG, PNG বা WebP হতে হবে"); return; }
    setPhotoErr(""); setPhotoBusy(true); setPreview(URL.createObjectURL(file));
    try { await uploadImage(file, "/me/avatar"); await refresh(); toast.success("প্রোফাইল ছবি আপডেট হয়েছে"); }
    catch (e) { setPhotoErr((e as Error).message); } finally { setPhotoBusy(false); setPreview(null); }
  };
  const removePhoto = async () => { try { await del("/me/avatar"); await refresh(); toast.success("ছবি সরানো হয়েছে"); } catch { /* টোস্টে দেখানো হয়েছে */ } };
  const askVerify = async () => { try { await post("/me/verify-request"); await refresh(); toast.success("অনুরোধ পাঠানো হয়েছে — অ্যাডমিন যাচাই করে জানাবেন"); } catch { /* টোস্টে দেখানো হয়েছে */ } };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setPErr("");
    if (locked) return setPErr(`প্রোফাইলের তথ্য মাসে একবারই বদলানো যায় — আর ${daysLeft} দিন পরে বদলাতে পারবেন`);
    setPBusy(true);
    try {
      await put("/me", {
        name: f.name.trim(), address: f.address.trim() || null,
        ...(idChanged ? { phone: f.phone.trim() || null, email: f.email.trim().toLowerCase() || null, current_password: f.current } : {}),
      });
      await refresh(); setF((p) => ({ ...p, current: "" })); toast.success("প্রোফাইল সেভ হয়েছে");
    } catch (x) { setPErr((x as Error).message); } finally { setPBusy(false); }
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault(); setWErr("");
    if (pw.next !== pw.again) return setWErr("নতুন পাসওয়ার্ড দুই ঘরে একই হয়নি");
    setWBusy(true);
    try {
      await post("/me/password", { current_password: pw.current, password: pw.next, password_confirmation: pw.again });
      setPw({ current: "", next: "", again: "" }); toast.success("পাসওয়ার্ড বদলানো হয়েছে — অন্য ডিভাইস থেকে লগআউট হয়ে গেছে");
    } catch (x) { setWErr((x as Error).message); } finally { setWBusy(false); }
  };

  const cur: Sec = sec ?? "info"; // ডেস্কটপে কিছু বাছা না থাকলে প্রথমটা দেখায়
  const MENU: { id: Sec; ic: string; bg: string; t: string; s: string; badge?: number }[] = [
    { id: "info", ic: "👤", bg: "#2563eb", t: "ব্যক্তিগত তথ্য", s: "নাম, মোবাইল, ইমেইল, ঠিকানা" },
    { id: "photo", ic: "📸", bg: "#7c3aed", t: "প্রোফাইল ছবি ও ভেরিফিকেশন", s: user.is_verified ? "ভেরিফাইড ✓" : user.verify_requested ? "অনুরোধ পাঠানো হয়েছে" : "ছবি বদলান, ভেরিফাই করান" },
    { id: "pass", ic: "🔒", bg: "#059669", t: "পাসওয়ার্ড ও নিরাপত্তা", s: "পাসওয়ার্ড পরিবর্তন" },
    { id: "warn", ic: "⚠️", bg: "#dc2626", t: "ওয়ার্নিং ও নোটিশ", s: unreadWarns ? `${unreadWarns.toLocaleString("bn-BD")}টি নতুন` : "অ্যাডমিনের পাঠানো বার্তা", badge: unreadWarns },
    { id: "look", ic: "🎨", bg: "#d97706", t: "চেহারা ও অ্যাপ সেটিংস", s: "থিম, অক্ষরের আকার, লেআউট, ইফেক্ট" },
  ];
  const LINKS: [string, string, string, string][] = [
    ["/account?tab=messages", "🔔", "#0891b2", "মেসেজ ও নোটিফিকেশন"],
    ["/account?tab=refer", "🎁", "#db2777", "রেফার ও বোনাস"],
    ["/account?tab=withdraw", "💸", "#16a34a", "টাকা তুলুন"],
    ["/account?tab=orders", "📦", "#9333ea", "আমার অর্ডার"],
  ];
  const curTitle = MENU.find((m) => m.id === cur)?.t ?? "সেটিংস";

  return (
    <div className="fb-set">
      {/* বাম: মেনু (মোবাইলে কিছু বাছা না থাকলে শুধু এটাই দেখায়) */}
      <aside className={`fb-menu ${sec ? "fb-hide-sm" : ""}`} aria-label="সেটিংস মেনু">
        <div className="fb-me">
          <Avatar src={user.avatar} name={user.name} size={52} />
          <div className="min-w-0"><p className="flex items-center gap-1.5 font-bold"><span className="truncate">{user.name}</span>{user.is_verified && <VerifiedBadge />}</p><p className="muted truncate text-xs">আইডি: {user.id}</p></div>
        </div>

        <p className="fb-cap">অ্যাকাউন্ট সেটিংস</p>
        <div className="fb-group">
          {MENU.map((m) => (
            <button key={m.id} type="button" onClick={() => open(m.id)} aria-current={sec === m.id ? "page" : undefined} className={`fb-item press ${!sec && m.id === cur ? "fb-desk-on" : ""}`}>
              <span className="fb-ic" style={{ background: m.bg }}>{m.ic}</span>
              <span className="min-w-0 flex-1 text-left"><b className="block truncate text-[.95rem]">{m.t}</b><span className="muted block truncate text-xs">{m.s}</span></span>
              {!!m.badge && <span className="badge b-red">{m.badge.toLocaleString("bn-BD")}</span>}
              <Chev />
            </button>
          ))}
        </div>

        <p className="fb-cap">শর্টকাট</p>
        <div className="fb-group">
          {LINKS.map(([href, ic, bg, t]) => (
            <Link key={href} href={href} className="fb-item press">
              <span className="fb-ic" style={{ background: bg }}>{ic}</span>
              <b className="min-w-0 flex-1 truncate text-left text-[.95rem]">{t}</b><Chev />
            </Link>
          ))}
        </div>

        <div className="fb-group mt-4">
          <button type="button" className="fb-item press" onClick={async () => { await logout(); }}>
            <span className="fb-ic" style={{ background: "#475569" }}>🚪</span>
            <b className="flex-1 text-left text-[.95rem] text-[var(--red)]">লগআউট</b>
          </button>
        </div>
      </aside>

      {/* ডান: কন্টেন্ট (মোবাইলে ← ব্যাক বার সহ) */}
      <div className={`fb-pane ${sec ? "" : "fb-hide-sm"}`}>
        <div className="fb-bar">
          <button type="button" className="fb-back press" onClick={back} aria-label="পেছনে যান"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 6-6 6 6 6" /></svg></button>
          <h2 className="truncate font-extrabold">{curTitle}</h2>
        </div>
        <div className="grid gap-4">
          {cur === "warn" && (<>
      {/* ওয়ার্নিং ও নোটিশ */}
      <section id="set-warn" className="card app-section scroll-mt-24" style={unreadWarns ? { borderColor: "rgba(239,68,68,.45)" } : undefined}>
        <h2 className="font-bold"><span className="app-ico" style={{ background: "rgba(239,68,68,.18)" }}>⚠️</span> ওয়ার্নিং ও নোটিশ {unreadWarns > 0 && <span className="badge b-red">{unreadWarns.toLocaleString("bn-BD")} নতুন</span>}</h2>
        {warns === null ? <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>
          : warns.length === 0 ? <p className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-3.5 text-sm">✅ আপনার অ্যাকাউন্টে কোনো ওয়ার্নিং নেই। নিয়ম মেনে চলার জন্য ধন্যবাদ!</p>
          : (
            <ul className="mt-4 grid gap-3">
              {warns.map((m) => (
                <li key={m.id} className={`rounded-2xl border p-3.5 ${m.read ? "border-white/10 bg-white/[.03]" : "border-red-400/40 bg-red-400/10"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold">{m.read ? "⚠️" : "🚨"} {m.title}</p>
                    <span className="muted shrink-0 text-[11px]">{fdate(m.created_at)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-white/85">{m.body}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.link && <a className="btn btn-ghost btn-sm press" href={m.link}>বিস্তারিত দেখুন</a>}
                    {!m.read && <button className="btn btn-sm press" onClick={() => markRead(m.id)}>✓ পড়েছি</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
      </section>

          </>)}
          {cur === "photo" && (<>
      {/* প্রোফাইল ছবি + ভেরিফাই */}
      <section id="set-photo" className="card app-section scroll-mt-24">
        <h2 className="font-bold"><span className="app-ico">📸</span> প্রোফাইল ছবি ও ভেরিফিকেশন</h2>
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center">
            <label
              className={`up-ring ${drag ? "up-drop" : ""} ${photoBusy ? "pointer-events-none" : ""}`}
              aria-label={user.avatar ? "ছবি বদলান" : "ছবি যোগ করুন"}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pickPhoto(e.dataTransfer.files?.[0]); }}
            >
              <span className="up-img">
                {preview
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={preview} alt="নতুন ছবি" />
                  : <Avatar src={user.avatar} name={user.name} size={124} />}
              </span>
              {photoBusy && <span className="up-busy"><span className="up-spin" /></span>}
              <span className="up-cam" aria-hidden>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
              </span>
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <p className="muted mt-4 text-center text-xs">ছবিতে চাপুন{drag ? "" : " বা টেনে এনে ছাড়ুন"}<br />JPG · PNG · WebP — সর্বোচ্চ ২ MB</p>
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="flex flex-wrap items-center justify-center gap-2 text-lg font-bold sm:justify-start">{user.name} {user.is_verified && <VerifiedBadge className="!h-5 !w-5 !text-xs" />} <span className="badge b-violet">ID: {user.id}</span></p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <label className={`btn btn-sm press cursor-pointer ${photoBusy ? "pointer-events-none opacity-60" : ""}`}>
                {photoBusy ? "আপলোড হচ্ছে…" : user.avatar ? "🖼️ ছবি বদলান" : "🖼️ ছবি যোগ করুন"}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {user.avatar && <button className="btn btn-ghost btn-sm press" onClick={removePhoto} disabled={photoBusy}>🗑️ ছবি সরান</button>}
            </div>
            <Msg t={photoErr} />
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.03] p-3.5 text-left text-sm">
              {user.is_verified ? <p>✅ আপনার অ্যাকাউন্ট <b>ভেরিফাইড</b> — পণ্য ও কমেন্টে নীল টিক দেখা যায়।</p>
                : user.verify_requested ? <p>⏳ ভেরিফিকেশনের অনুরোধ পাঠানো হয়েছে — অ্যাডমিন যাচাই করে জানাবেন।</p>
                : <>
                  <p className="muted">ভেরিফাইড হলে আপনার পণ্য ও কমেন্টে নীল টিক দেখা যায়, ক্রেতারা বেশি ভরসা পায়। অনুরোধের আগে নিজের স্পষ্ট প্রোফাইল ছবি দিন।</p>
                  <button className="btn btn-sm press mt-3" disabled={!user.avatar} onClick={askVerify}>{user.avatar ? "✓ ভেরিফাইডের অনুরোধ করুন" : "আগে প্রোফাইল ছবি দিন"}</button>
                </>}
            </div>
          </div>
        </div>
      </section>

          </>)}
          {cur === "info" && (<>
      {/* প্রোফাইল তথ্য */}
      <form id="set-info" onSubmit={saveProfile} className="card app-section scroll-mt-24">
        <h2 className="font-bold"><span className="app-ico">👤</span> আমার তথ্য</h2>
        {locked
          ? <p className="mt-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm">🔒 তথ্য মাসে <b>একবারই</b> বদলানো যায়। আপনি সম্প্রতি বদলেছেন — আবার বদলাতে পারবেন <b>{lockUntil!.toLocaleDateString("bn-BD", { dateStyle: "long" })}</b> থেকে (আর {daysLeft.toLocaleString("bn-BD")} দিন)।</p>
          : <p className="mt-3 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-3 text-sm">ℹ️ নাম, মোবাইল, ইমেইল ও ঠিকানা <b>মাসে একবার</b> বদলানো যায়। সেভ করার আগে ভালো করে দেখে নিন।</p>}
        <label className="label mt-4">নাম</label><input className="input" value={f.name} disabled={locked} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={80} />
        <label className="label mt-3">মোবাইল নম্বর</label><input className="input" inputMode="tel" value={f.phone} disabled={locked} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="01712345678" maxLength={20} />
        <label className="label mt-3">ইমেইল</label><input className="input" type="email" autoCapitalize="none" value={f.email} disabled={locked} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@gmail.com" maxLength={120} />
        <p className="muted mt-1 text-xs">মোবাইল বা ইমেইল — যেকোনো একটি দিয়ে লগইন করা যাবে। অন্তত একটি রাখতে হবে।</p>
        <label className="label mt-3">ঠিকানা</label><textarea className="input" rows={2} value={f.address} disabled={locked} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={255} />
        {idChanged && (
          <div className="mt-3 rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold)]/5 p-3">
            <label className="label">🔒 মোবাইল/ইমেইল বদলাতে বর্তমান পাসওয়ার্ড দিন</label>
            <input className="input" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />
          </div>
        )}
        <Msg t={pErr} />
        <button className="btn btn-gold press mt-5 w-full sm:w-auto" disabled={pBusy || locked}>{pBusy ? "সেভ হচ্ছে…" : locked ? `🔒 ${daysLeft.toLocaleString("bn-BD")} দিন পরে বদলানো যাবে` : "💾 পরিবর্তন সেভ করুন"}</button>
      </form>

          </>)}
          {cur === "pass" && (<>
      {/* পাসওয়ার্ড */}
      <form id="set-pass" onSubmit={changePw} className="card app-section scroll-mt-24">
        <h2 className="font-bold"><span className="app-ico">🔒</span> পাসওয়ার্ড পরিবর্তন</h2>
        <label className="label mt-4">বর্তমান পাসওয়ার্ড</label><input className="input" type={show ? "text" : "password"} autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
        <label className="label mt-3">নতুন পাসওয়ার্ড <span className="muted font-normal">(কমপক্ষে ৬ অক্ষর)</span></label><input className="input" type={show ? "text" : "password"} autoComplete="new-password" minLength={6} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
        {pw.next && (
          <div aria-live="polite">
            <div className="pw-meter">{[1, 2, 3, 4].map((n) => <i key={n} style={n <= st ? { background: S_COLOR[st] } : undefined} />)}</div>
            <p className="mt-1 text-xs" style={{ color: S_COLOR[st] || undefined }}>{S_LABEL[st] || "খুব ছোট"}</p>
          </div>
        )}
        <label className="label mt-3">নতুন পাসওয়ার্ড আবার</label><input className="input" type={show ? "text" : "password"} autoComplete="new-password" minLength={6} value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} required />
        {pw.again && <p className="mt-1 text-xs" style={{ color: pw.again === pw.next ? "#22c55e" : "#ef4444" }}>{pw.again === pw.next ? "✓ দুই ঘর মিলেছে" : "দুই ঘর মেলেনি"}</p>}
        <label className="muted mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> পাসওয়ার্ড দেখুন</label>
        <Msg t={wErr} />
        <button className="btn press mt-5 w-full sm:w-auto" disabled={wBusy}>{wBusy ? "বদলানো হচ্ছে…" : "🔑 পাসওয়ার্ড বদলান"}</button>
        <p className="muted mt-3 text-xs">পাসওয়ার্ড বদলালে এই ডিভাইস ছাড়া বাকি সব জায়গা থেকে লগআউট হয়ে যাবে।</p>
      </form>
          </>)}
          {cur === "look" && <SettingsPanel embedded />}
        </div>
      </div>
    </div>
  );
}
