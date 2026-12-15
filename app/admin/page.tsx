"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Providers";
import { bn, tk } from "@/lib/format";
import { api } from "@/lib/client";
import { toast } from "@/lib/toast";
import AccountsTab from "./AccountsTab";
import BrandsTab from "./BrandsTab";
import LandingsTab from "./LandingsTab";
import CategoriesTab from "./CategoriesTab";
import Icon from "./icons";
import HomeTab from "./HomeTab";
import SlidersTab from "./SlidersTab";
import ImportTab from "./ImportTab";
import OrdersTab from "./OrdersTab";
import Overview from "./Overview";
import StatsTab from "./StatsTab";
import { playOrder, playTick, setSoundOn, soundOn, unlockAudio } from "./sound";
import ThemeMenu from "./ThemeMenu";
import { useTheme } from "./ThemeProvider";
import TransactionsTab from "./TransactionsTab";
import ProductsTab from "./ProductsTab";
import CommentsTab from "./CommentsTab";
import ContactTab from "./ContactTab";
import DevicesTab from "./DevicesTab";
import MarketsTab from "./MarketsTab";
import MessagesTab from "./MessagesTab";
import NewsTab from "./NewsTab";
import ReferralsTab from "./ReferralsTab";
import { TABS, type Tab } from "./tabs";
import VerifyTab from "./VerifyTab";
import UsersTab from "./UsersTab";
import { useLiveOrders } from "./useLiveOrders";
import { useStats } from "./useStats";
import WithdrawalsTab from "./WithdrawalsTab";

export default function Admin() {
  const { user, loading, login, logout } = useAuth();
  const isAdmin = user?.role === "admin";
  const { s, err, upd } = useStats(isAdmin);
  const [tab, setTab] = useState<Tab>("overview");
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false); // মোবাইল ড্রয়ার
  const { mode, toggle } = useTheme();
  const [snd, setSnd] = useState(true);
  const live = useLiveOrders(isAdmin, (got, count) => {
    playOrder();
    toast.success(count > 1 ? `🛒 ${bn(count)}টি নতুন অর্ডার এসেছে!` : `🛒 নতুন অর্ডার ${got[0]?.order_no ?? ""}${got[0] ? ` · ${tk(got[0].total)}` : ""}`);
  });

  // সাউন্ডের সেভ করা পছন্দ + ব্রাউজারের অটোপ্লে-ব্লক খুলতে প্রথম ট্যাপে অডিও "আনলক"
  useEffect(() => {
    setSnd(soundOn());
    const u = () => unlockAudio();
    window.addEventListener("pointerdown", u, { once: true }); window.addEventListener("keydown", u, { once: true });
    return () => { window.removeEventListener("pointerdown", u); window.removeEventListener("keydown", u); };
  }, []);
  // ল্যান্ডিং রিকোয়েস্টের অপেক্ষমাণ সংখ্যা (সাইডবারের লাল ব্যাজ) — ব্যাকগ্রাউন্ডে, এরর হলে চুপ
  const [lpPending, setLpPending] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    const f = () => { if (document.visibilityState === "visible") api<{ landings: { status: string }[] }>("/admin/landings", { silent: true }).then((r) => setLpPending((r.landings ?? []).filter((x) => x.status === "pending").length)).catch(() => {}); };
    f(); const t = setInterval(f, 30000); return () => clearInterval(t);
  }, [isAdmin]);
  // ভেরিফাই রিকোয়েস্টের অপেক্ষমাণ সংখ্যা (সাইডবারের "অ্যাকাউন্ট" ব্যাজ)
  const [verifyReq, setVerifyReq] = useState(0);
  const loadVerifyReq = () => api<{ counts: { requests: number } }>("/admin/verifications?counts=1", { silent: true }).then((r) => setVerifyReq(r.counts?.requests ?? 0)).catch(() => {});
  useEffect(() => {
    if (!isAdmin) return;
    loadVerifyReq(); const t = setInterval(() => { if (document.visibilityState === "visible") loadVerifyReq(); }, 60000); return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);
  const toggleSound = () => { const v = !snd; setSnd(v); setSoundOn(v); if (v) playOrder(); };

  // ব্রাউজার ট্যাবের টাইটেলে পেন্ডিং অর্ডারের সংখ্যা
  const pend = live?.pending ?? 0;
  useEffect(() => { document.title = (pend > 0 ? `(${pend}) ` : "") + "অ্যাডমিন ড্যাশবোর্ড"; }, [pend]);

  const go = (t: Tab) => { playTick(); setTab(t); setOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); };

  // ড্রয়ার খোলা থাকলে Esc দিয়ে বন্ধ, আর পেছনের পেজ স্ক্রল বন্ধ
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open]);

  if (loading) return <p className="muted p-10 text-center">লোড হচ্ছে…</p>;

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center p-4">
        <form
          onSubmit={async (e) => { e.preventDefault(); setMsg(""); setBusy(true); try { await login(id.trim(), pw); } catch (x) { setMsg((x as Error).message); } finally { setBusy(false); } }}
          className="card w-full max-w-sm p-7"
        >
          <p className="text-center text-3xl">🛡️</p>
          <h1 className="mt-2 text-center text-xl font-extrabold"><span className="gold-text">অ্যাডমিন</span> লগইন</h1>
          <p className="muted mt-1 text-center text-xs">My Shopings ম্যানেজমেন্ট প্যানেল</p>
          <label className="label mt-6">মোবাইল নম্বর</label>
          <input className="input" value={id} onChange={(e) => setId(e.target.value)} autoFocus required inputMode="tel" autoComplete="username" placeholder="01700000000" />
          <label className="label mt-4">পাসওয়ার্ড</label>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="current-password" />
          {msg && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]">{msg}</p>}
          <button className="btn btn-gold mt-5 w-full" disabled={busy}>{busy ? "অপেক্ষা করুন…" : "প্রবেশ করুন"}</button>
          <Link href="/" className="muted mt-4 block text-center text-xs hover:text-white">← সাইটে ফিরে যান</Link>
        </form>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center p-4">
        <div className="card w-full max-w-sm p-7 text-center">
          <p className="text-4xl">🔒</p>
          <p className="mt-3 font-semibold">এই পেজ শুধু অ্যাডমিনের জন্য</p>
          <p className="muted mt-1 text-sm">আপনি <b>{user.name}</b> হিসেবে লগইন আছেন। অ্যাডমিন অ্যাকাউন্টে ঢুকতে আগে লগআউট করুন।</p>
          <div className="mt-5 flex justify-center gap-2"><Link href="/" className="btn btn-ghost">সাইটে যান</Link><button className="btn" onClick={() => logout()}>লগআউট</button></div>
        </div>
      </div>
    );
  }

  // সাইডবারের লাল সংখ্যা: কোথায় কাজ বাকি
  const badge: Partial<Record<Tab, number>> = {
    orders: live?.pending ?? s?.business.pending_orders ?? 0,
    withdrawals: s?.business.pending_withdrawals ?? 0,
    products: s?.business.pending_products ?? 0,
    referrals: s?.business.pending_referrals ?? 0,
    landings: lpPending,
    verify: verifyReq,
  };

  const pendingAll = (badge.orders ?? 0) + (badge.withdrawals ?? 0) + (badge.products ?? 0) + (badge.referrals ?? 0) + (badge.landings ?? 0) + (badge.verify ?? 0);
  const sel = TABS.find((t) => t[0] === tab);
  return (
    <div className="flex min-h-screen">
      <div className={`adm-overlay ${open ? "show" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />

      <aside id="adm-sidebar" className={`adm-side ${open ? "open" : ""}`} aria-label="সাইডবার">
        <div className="flex items-center justify-between px-2 pb-4 pt-1">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--accent-2)] to-[var(--accent)] text-sm font-black text-[var(--on-accent)] shadow-lg shadow-[rgba(var(--accent-rgb),.35)]">M</span>
            <span className="text-base font-extrabold leading-tight">My Shopings<span className="muted block text-[10px] font-normal">অ্যাডমিন প্যানেল</span></span>
          </span>
          <button type="button" className="adm-ibtn lg:hidden" onClick={() => setOpen(false)} aria-label="মেনু বন্ধ করুন"><Icon n="close" /></button>
        </div>
        <p className="muted px-3 pb-2 text-[11px]">ম্যানেজমেন্ট</p>
        <nav className="flex flex-1 flex-col gap-1" aria-label="অ্যাডমিন মেনু">
          {TABS.map(([k, ic, l]) => (
            <button key={k} onClick={() => go(k)} aria-current={tab === k ? "page" : undefined} className="adm-nav text-left">
              <Icon n={ic} /><span className="flex-1">{l}</span>
              {!!badge[k] && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--accent)] px-1 text-[11px] font-extrabold text-[var(--on-accent)]">{badge[k]}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-4 border-t border-[var(--line)] pt-3 text-sm">
          <p className="muted px-2 text-xs">লগইন: <b className="text-[var(--text)]">{user.name}</b></p>
          <Link href="/" className="adm-nav mt-1"><Icon n="home" /><span>সাইটে যান</span></Link>
          <button className="adm-nav !text-[var(--red)]" onClick={() => logout()}><Icon n="logout" /><span>লগআউট</span></button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="adm-top">
          <button type="button" className="adm-ibtn lg:hidden" onClick={() => setOpen(true)} aria-label="মেনু খুলুন" aria-expanded={open} aria-controls="adm-sidebar"><Icon n="menu" /></button>
          <form className="relative min-w-0 max-w-md flex-1" onSubmit={(e) => { e.preventDefault(); go("products"); }}>
            <span className="muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"><Icon n="search" /></span>
            <input className="input adm-search !rounded-full !py-2 !pl-9 text-sm" placeholder="খুঁজুন…" aria-label="খুঁজুন" />
          </form>
          <span className="muted ml-1 hidden truncate text-sm font-semibold lg:hidden sm:inline">{sel?.[2]}</span>
          {live && <span className="adm-livepill ml-auto hidden md:inline-flex" title="লাইভ — প্রতি ৬ সেকেন্ডে আপডেট"><i className="h-2 w-2 animate-pulse rounded-full bg-[var(--green)]" />আজ <b key={live.today} className="adm-bump">{bn(live.today)}</b> অর্ডার · পেন্ডিং <b key={live.pending} className="adm-bump">{bn(live.pending)}</b></span>}
          <span className="muted hidden items-center gap-1.5 text-xs xl:inline-flex"><i className="h-2 w-2 animate-pulse rounded-full bg-[var(--green)]" />{s ? `${s.online} অনলাইন` : "…"}</span>
          <button type="button" className={`adm-ibtn ml-auto md:ml-0 ${snd ? "" : "off"}`} onClick={toggleSound} aria-pressed={snd} aria-label={snd ? "সাউন্ড বন্ধ করুন" : "সাউন্ড চালু করুন"} title={snd ? "সাউন্ড চালু (নতুন অর্ডারে বাজবে)" : "সাউন্ড বন্ধ"}><Icon n={snd ? "volume" : "mute"} /></button>
          <ThemeMenu />
          <button type="button" role="switch" aria-checked={mode === "light"} onClick={() => { toggle(); }} className="adm-theme" aria-label={mode === "dark" ? "লাইট মোডে যান" : "ডার্ক মোডে যান"} title="লাইট / ডার্ক">
            <span className={mode === "light" ? "on" : ""}><Icon n="sun" /></span>
            <span className="adm-switch"><i /></span>
            <span className={mode === "dark" ? "on" : ""}><Icon n="moon" /></span>
          </button>
          <button type="button" className="adm-ibtn" aria-label="নোটিফিকেশন" title={`${pendingAll}টি কাজ বাকি`} onClick={() => go((badge.orders ? "orders" : badge.withdrawals ? "withdrawals" : "products") as Tab)}>
            <Icon n="bell" />
            {pendingAll > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--red)] px-1 text-[10px] font-bold text-white">{pendingAll}</span>}
          </button>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--accent-2)] to-[var(--accent)] text-sm font-bold text-[var(--on-accent)]" title={user.name}>{user.name[0]}</span>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1500px] flex-1 p-3 sm:p-5">
          {tab === "overview" && <Overview s={s} err={err} upd={upd} go={go} live={live} />}
          {tab === "home" && <HomeTab />}
          {tab === "sliders" && <SlidersTab />}
          {tab === "orders" && <OrdersTab />}
          {tab === "products" && <ProductsTab />}
          {tab === "categories" && <CategoriesTab />}
          {tab === "brands" && <BrandsTab />}
          {tab === "landings" && <LandingsTab />}
          {tab === "markets" && <MarketsTab />}
          {tab === "withdrawals" && <WithdrawalsTab />}
          {tab === "accounts" && <AccountsTab onChanged={loadVerifyReq} />}
          {tab === "verify" && <VerifyTab onChanged={loadVerifyReq} />}
          {tab === "users" && <UsersTab />}
          {tab === "referrals" && <ReferralsTab />}
          {tab === "devices" && <DevicesTab />}
          {tab === "messages" && <MessagesTab />}
          {tab === "comments" && <CommentsTab />}
          {tab === "contact" && <ContactTab />}
          {tab === "news" && <NewsTab />}
          {tab === "stats" && <StatsTab s={s} />}
          {tab === "transactions" && <TransactionsTab />}
          {tab === "import" && <ImportTab />}
        </main>
      </div>
    </div>
  );
}
