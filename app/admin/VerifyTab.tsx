"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, post, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";

type V = {
  id: string; name: string; phone: string | null; email: string | null; avatar?: string | null; is_blocked: boolean; joined: string;
  requested_at?: string | null; verified_at?: string | null; products_count: number; orders_count: number;
};
type Res = { requests: V[]; verified: V[]; counts: { requests: number; verified: number } };
type Act = "verify" | "unverify" | "reject_verify";
type View = "requests" | "verified";

/** অ্যাডমিন: ভেরিফাই অ্যাকাউন্ট — রিকোয়েস্ট তালিকা (অনুমোদন/বাতিল), ভেরিফাইড তালিকা (টিক সরানো), আইডি/ফোন দিয়ে সরাসরি যোগ */
export default function VerifyTab({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<Res | null>(null);
  const [view, setView] = useState<View>("requests");
  const [q, setQ] = useState("");
  const [qs, setQs] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [addId, setAddId] = useState("");
  const [rejecting, setRejecting] = useState<string[] | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    try { setData(await api<Res>(`/admin/verifications${qs ? `?q=${encodeURIComponent(qs)}` : ""}`)); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  }, [qs]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setTimeout(() => setQs(q.trim()), 350); return () => clearTimeout(t); }, [q]); // টাইপ থামলে খুঁজবে

  const list = useMemo(() => (view === "requests" ? data?.requests : data?.verified) ?? [], [data, view]);
  const allOn = list.length > 0 && list.every((u) => sel.has(u.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const picked = [...sel].filter((id) => list.some((u) => u.id === id));

  const run = async (ids: string[], action: Act, why?: string) => {
    if (!ids.length) return toast.error("আগে তালিকা থেকে কাউকে বেছে নিন");
    setBusy(true);
    try {
      const r = await put("/admin/users-bulk", { ids, action, reason: why || undefined });
      toast.success(`${bn(r.changed ?? ids.length)} জনের কাজ সম্পন্ন`);
      setSel(new Set()); setRejecting(null); setReason(""); await load(); onChanged?.();
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  const add = async () => {
    const id = addId.trim();
    if (!id) return toast.error("আইডি (যেমন U10005) বা ফোন নম্বর লিখুন");
    setBusy(true);
    try {
      const r = await post<{ user: V }>("/admin/verifications/add", { id });
      toast.success(`✅ ${r.user.name} এখন ভেরিফাইড`);
      setAddId(""); setView("verified"); await load(); onChanged?.();
    } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">ভেরিফাই অ্যাকাউন্ট</h1>
      <p className="muted mt-1 text-sm">ব্যবহারকারীদের নীল টিকের অনুরোধ যাচাই করে অনুমোদন বা বাতিল করুন। ভেরিফাইডদের তালিকা দেখুন, বা আইডি/ফোন দিয়ে সরাসরি যোগ করুন।</p>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-md">
        <button className={`card p-4 text-left ${view === "requests" ? "ring-2 ring-[var(--gold,#f59e0b)]" : ""}`} onClick={() => { setView("requests"); setSel(new Set()); }}>
          <p className="muted text-xs">⏳ অপেক্ষমাণ রিকোয়েস্ট</p><p className="text-2xl font-extrabold">{bn(data?.counts.requests ?? 0)}</p>
        </button>
        <button className={`card p-4 text-left ${view === "verified" ? "ring-2 ring-[var(--gold,#f59e0b)]" : ""}`} onClick={() => { setView("verified"); setSel(new Set()); }}>
          <p className="muted text-xs">✔ ভেরিফাইড অ্যাকাউন্ট</p><p className="text-2xl font-extrabold">{bn(data?.counts.verified ?? 0)}</p>
        </button>
      </div>

      <div className="card mt-4 p-4">
        <p className="text-sm font-bold">➕ ভেরিফাইড তালিকায় যোগ করুন</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className="input !w-full sm:!w-72" placeholder="ইউজার আইডি (U10005) বা ফোন" value={addId} onChange={(e) => setAddId(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} aria-label="ভেরিফাই করতে আইডি বা ফোন" />
          <button disabled={busy} className="btn btn-gold btn-sm" onClick={add}>✓ ভেরিফাই করুন</button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input className="input !w-full sm:!w-72" placeholder="আইডি / নাম / ফোন দিয়ে খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} aria-label="খুঁজুন" />
        <label className="chip cursor-pointer"><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(list.map((u) => u.id)))} /> সব বেছে নিন</label>
        <span className="muted text-xs">{bn(list.length)} জন · বাছাই {bn(picked.length)}</span>
      </div>

      {picked.length > 0 && (
        <div className="acc-bar" role="toolbar" aria-label="বাছাই করাদের কাজ">
          <b>{bn(picked.length)} জন বাছাই</b>
          {view === "requests" ? <>
            <button disabled={busy} className="btn btn-gold btn-sm" onClick={() => run(picked, "verify")}>✓ সবাইকে অনুমোদন</button>
            <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => { setRejecting(picked); setReason(""); }}>✕ রিকোয়েস্ট বাতিল</button>
          </> : <button disabled={busy} className="btn btn-danger btn-sm" onClick={() => { if (confirm(`${bn(picked.length)} জনের নীল টিক সরাবেন?`)) run(picked, "unverify"); }}>টিক সরান</button>}
        </div>
      )}

      {rejecting && (
        <div className="card mt-3 p-4">
          <p className="text-sm font-bold">{bn(rejecting.length)} জনের রিকোয়েস্ট বাতিল — কারণ (ইউজার নোটিফিকেশনে দেখবে, ঐচ্ছিক)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input className="input !w-full sm:!w-96" maxLength={200} placeholder="যেমন: প্রোফাইল ছবিতে আপনার মুখ স্পষ্ট নয়" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="বাতিলের কারণ" />
            <button disabled={busy} className="btn btn-danger btn-sm" onClick={() => run(rejecting, "reject_verify", reason.trim())}>বাতিল করুন</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setRejecting(null)}>থাক</button>
          </div>
        </div>
      )}

      <ul className="acc-list mt-3">
        {list.map((u) => (
          <li key={u.id} className={`acc-card ${u.is_blocked ? "off" : ""} ${sel.has(u.id) ? "on" : ""}`}>
            <input type="checkbox" checked={sel.has(u.id)} onChange={() => toggle(u.id)} aria-label={`${u.name} বেছে নিন`} />
            <span className="acc-av">{u.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={u.avatar} alt="" /> : (u.name?.[0] ?? "?")}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <b className="truncate">{u.name}</b><span className="badge b-violet">{u.id}</span>
                {view === "verified" ? <span className="badge b-blue">✔ ভেরিফাইড</span> : <span className="badge b-amber">⏳ রিকোয়েস্ট</span>}
                {u.is_blocked && <span className="badge b-red">নিষ্ক্রিয়</span>}
              </div>
              <p className="muted truncate text-xs">{u.phone ?? "—"}{u.email ? ` · ${u.email}` : ""} · যোগদান {fdate(u.joined)}</p>
              <p className="muted text-[11px]">পণ্য {bn(u.products_count)} · অর্ডার {bn(u.orders_count)}{view === "requests" && u.requested_at ? ` · রিকোয়েস্ট ${fdate(u.requested_at)}` : ""}{view === "verified" && u.verified_at ? ` · ভেরিফাইড ${fdate(u.verified_at)}` : ""}</p>
            </div>
            <div className="acc-act">
              {view === "requests" ? <>
                <button disabled={busy || u.is_blocked} className="btn btn-gold btn-sm" onClick={() => run([u.id], "verify")}>✓ অনুমোদন</button>
                <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => { setRejecting([u.id]); setReason(""); }}>✕ বাতিল</button>
              </> : <button disabled={busy} className="btn btn-ghost btn-sm" onClick={() => { if (confirm(`${u.name}-এর নীল টিক সরাবেন?`)) run([u.id], "unverify"); }}>টিক সরান</button>}
            </div>
          </li>
        ))}
      </ul>
      {data && !list.length && <p className="muted p-4 text-sm">{view === "requests" ? "এখন কোনো অপেক্ষমাণ রিকোয়েস্ট নেই 🎉" : "এই তালিকায় কেউ নেই।"}</p>}
    </div>
  );
}
