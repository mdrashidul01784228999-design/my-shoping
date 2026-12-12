"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";
import BlockModal from "./BlockModal";

type A = {
  id: string; name: string; phone: string | null; email: string | null; role: string; avatar?: string | null;
  is_blocked: boolean; blocked_reason: string | null; is_verified: boolean; verify_requested?: boolean;
  verify_requested_at?: string | null; joined: string;
};
type Flt = "requests" | "verified" | "active" | "inactive" | "all";
type Act = "block" | "unblock" | "verify" | "unverify" | "reject_verify";

/** অ্যাকাউন্ট: ভেরিফাই রিকোয়েস্ট তালিকা + সক্রিয়/নিষ্ক্রিয় তালিকা, বেছে নিয়ে একসঙ্গে কাজ */
export default function AccountsTab({ onChanged }: { onChanged?: () => void }) {
  const [list, setList] = useState<A[]>([]);
  const [flt, setFlt] = useState<Flt>("requests");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [askBlock, setAskBlock] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    try { setList(((await api("/admin/users")).users as A[]).filter((u) => u.role !== "admin")); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const cnt = useMemo(() => ({
    requests: list.filter((u) => u.verify_requested && !u.is_verified).length,
    verified: list.filter((u) => u.is_verified).length,
    active: list.filter((u) => !u.is_blocked).length,
    inactive: list.filter((u) => u.is_blocked).length,
    all: list.length,
  }), [list]);

  const shown = useMemo(() => list.filter((u) =>
    (flt === "all" || (flt === "requests" ? u.verify_requested && !u.is_verified : flt === "verified" ? u.is_verified : flt === "active" ? !u.is_blocked : u.is_blocked)) &&
    (!q || [u.id, u.name, u.phone, u.email].some((x) => String(x ?? "").toLowerCase().includes(q.toLowerCase())))), [list, flt, q]);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOn = shown.length > 0 && shown.every((u) => sel.has(u.id));
  const toggleAll = () => setSel(allOn ? new Set() : new Set(shown.map((u) => u.id)));

  const run = async (ids: string[], action: Act, reason?: string) => {
    if (!ids.length) return toast.error("আগে তালিকা থেকে কাউকে বেছে নিন");
    setBusy(true);
    try {
      const r = await put("/admin/users-bulk", { ids, action, reason });
      toast.success(`${bn(r.changed ?? ids.length)} জনের কাজ সম্পন্ন`);
      setSel(new Set()); setAskBlock(null); await load(); onChanged?.();
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  const picked = [...sel].filter((id) => shown.some((u) => u.id === id));
  const TAB: [Flt, string][] = [["requests", "🔔 ভেরিফাই রিকোয়েস্ট"], ["active", "🟢 সক্রিয়"], ["inactive", "🔴 নিষ্ক্রিয়"], ["verified", "✔ ভেরিফাইড"], ["all", "সব"]];

  return (
    <div>
      <h1 className="text-2xl font-extrabold">অ্যাকাউন্ট</h1>
      <p className="muted mt-1 text-sm">ভেরিফাই রিকোয়েস্ট দেখুন, অনুমোদন বা বাতিল করুন; অ্যাকাউন্ট সক্রিয় / নিষ্ক্রিয় করুন। একসঙ্গে অনেকজনকে বেছে নেওয়া যায়।</p>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      <div className="acc-tabs mt-4">
        {TAB.map(([k, l]) => (
          <button key={k} onClick={() => { setFlt(k); setSel(new Set()); }} className={`chip ${flt === k ? "chip-on" : ""}`}>
            {l} <b>{bn(cnt[k])}</b>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input className="input !w-full sm:!w-72" placeholder="আইডি / নাম / ফোন দিয়ে খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} aria-label="অ্যাকাউন্ট খুঁজুন" />
        <label className="chip cursor-pointer"><input type="checkbox" checked={allOn} onChange={toggleAll} /> সব বেছে নিন</label>
        <span className="muted text-xs">{bn(shown.length)} জন · বাছাই {bn(picked.length)}</span>
      </div>

      {picked.length > 0 && (
        <div className="acc-bar" role="toolbar" aria-label="বাছাই করাদের কাজ">
          <b>{bn(picked.length)} জন বাছাই</b>
          <button disabled={busy} className="btn btn-gold btn-sm" onClick={() => run(picked, "verify")}>✓ ভেরিফাই অনুমোদন</button>
          <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run(picked, "reject_verify")}>✕ রিকোয়েস্ট বাতিল</button>
          <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run(picked, "unblock")}>🟢 সক্রিয় করুন</button>
          <button disabled={busy} className="btn btn-danger btn-sm" onClick={() => setAskBlock(picked)}>🔴 নিষ্ক্রিয় করুন</button>
        </div>
      )}

      {askBlock && <BlockModal title={`${bn(askBlock.length)} জনকে নিষ্ক্রিয় (ব্লক) করবেন?`} note="নিষ্ক্রিয় হলে সঙ্গে সঙ্গে লগআউট হবে। আবার সক্রিয় করলে সব ফিরে আসবে।" onConfirm={(reason) => run(askBlock, "block", reason)} onClose={() => setAskBlock(null)} />}

      <ul className="acc-list mt-3">
        {shown.map((u) => (
          <li key={u.id} className={`acc-card ${u.is_blocked ? "off" : ""} ${sel.has(u.id) ? "on" : ""}`}>
            <input type="checkbox" checked={sel.has(u.id)} onChange={() => toggle(u.id)} aria-label={`${u.name} বেছে নিন`} />
            <span className="acc-av">{u.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={u.avatar} alt="" /> : (u.name?.[0] ?? "?")}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <b className="truncate">{u.name}</b><span className="badge b-violet">{u.id}</span>
                {u.is_verified && <span className="badge b-blue">✔ ভেরিফাইড</span>}
                {u.verify_requested && !u.is_verified && <span className="badge b-amber">⏳ রিকোয়েস্ট</span>}
                <span className={`badge ${u.is_blocked ? "b-red" : "b-green"}`}>{u.is_blocked ? "নিষ্ক্রিয়" : "সক্রিয়"}</span>
              </div>
              <p className="muted truncate text-xs">{u.phone ?? "—"}{u.email ? ` · ${u.email}` : ""} · যোগদান {fdate(u.joined)}</p>
              {u.verify_requested_at && !u.is_verified && <p className="muted text-[11px]">রিকোয়েস্ট: {fdate(u.verify_requested_at)}</p>}
              {u.is_blocked && u.blocked_reason && <p className="text-[11px] text-[var(--red)]">কারণ: {u.blocked_reason}</p>}
            </div>
            <div className="acc-act">
              {u.verify_requested && !u.is_verified && <>
                <button disabled={busy} className="btn btn-gold btn-sm" onClick={() => run([u.id], "verify")}>✓ অনুমোদন</button>
                <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run([u.id], "reject_verify")}>✕ বাতিল</button>
              </>}
              {u.is_verified && <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => run([u.id], "unverify")}>টিক সরান</button>}
              {u.is_blocked
                ? <button disabled={busy} className="btn btn-sm" onClick={() => run([u.id], "unblock")}>🟢 সক্রিয়</button>
                : <button disabled={busy} className="btn btn-danger btn-sm" onClick={() => setAskBlock([u.id])}>🔴 নিষ্ক্রিয়</button>}
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="muted p-4 text-sm">এই তালিকায় কেউ নেই।</p>}
    </div>
  );
}
