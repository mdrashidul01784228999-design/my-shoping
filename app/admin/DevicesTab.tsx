"use client";

import { useCallback, useEffect, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";
import BlockModal from "./BlockModal";

type Acc = { id: string; name: string; phone: string | null; joined: string; is_blocked: boolean; blocked_reason: string | null; logins: number; last_seen: string; device: string };
type Group = { key: string; short: string; accounts: number; blocked: number; first_seen: string; last_seen: string; users: Acc[] };
type Data = { by: "device" | "ip"; min: number; groups: Group[]; summary: { tracked: number; suspicious: number; accounts: number; blocked: number; limit: number } };
type Pending = { kind: "user"; acc: Acc } | { kind: "group"; g: Group; keepOldest: boolean };

/** ডিভাইস যাচাই: একটি ফোন/কম্পিউটার (বা IP) থেকে কয়টি অ্যাকাউন্ট খোলা হয়েছে — তালিকাসহ, আর সেখান থেকেই ব্লক */
export default function DevicesTab() {
  const [by, setBy] = useState<"device" | "ip">("device");
  const [min, setMin] = useState(2);
  const [q, setQ] = useState("");
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);

  const load = useCallback(async () => {
    try { setD(await api(`/admin/devices?by=${by}&min=${min}${q ? `&q=${encodeURIComponent(q)}` : ""}`, { silent: true })); setErr(""); } catch (e) { setErr((e as Error).message); }
  }, [by, min, q]);
  useEffect(() => { const t = setTimeout(load, q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);

  const confirm = async (reason: string) => {
    if (!pending) return;
    try {
      if (pending.kind === "user") {
        await put(`/admin/users/${pending.acc.id}/block`, { blocked: true, reason });
        toast.success(`${pending.acc.name} ব্লক হয়েছে`);
      } else {
        const r = await put<{ blocked: number }>("/admin/devices/block", { by, key: pending.g.key, reason, keep_oldest: pending.keepOldest });
        toast.success(`${bn(r.blocked)}টি অ্যাকাউন্ট ব্লক হয়েছে`);
      }
      setPending(null); await load();
    } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  const unblock = async (a: Acc) => {
    if (!window.confirm(`${a.name} (${a.id}) কে আনব্লক করবেন?`)) return;
    try { await put(`/admin/users/${a.id}/block`, { blocked: false }); toast.success("আনব্লক হয়েছে"); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ }
  };

  const s = d?.summary;
  return (
    <div>
      <h1 className="text-2xl font-extrabold">ডিভাইস যাচাই</h1>
      <p className="muted mt-1 max-w-3xl text-sm">একই ফোন/কম্পিউটার থেকে কতগুলো অ্যাকাউন্ট খোলা বা ব্যবহার হয়েছে তার তালিকা। ফেক অ্যাকাউন্ট ও ভুয়া রেফার ধরতে এটা দেখুন।</p>
      <p className="mt-2 max-w-3xl rounded-xl border border-white/10 p-3 text-xs leading-6 muted">
        ⚠️ <b>সীমাবদ্ধতা:</b> ডিভাইস আইডি ব্রাউজারে রাখা একটি র‍্যান্ডম কোড — ব্রাউজারের ডেটা মুছলে বা ইনকগনিটো/অন্য ব্রাউজার ব্যবহার করলে নতুন আইডি হয়।
        আর &quot;IP অনুযায়ী&quot; তালিকায় একই বাসার ওয়াইফাই বা মোবাইল নেটওয়ার্কের সত্যিকারের মানুষও একসাথে আসতে পারে। তাই এটা প্রমাণ নয়, <b>সন্দেহের ইঙ্গিত</b> — ব্লকের আগে অ্যাকাউন্টগুলোর কাজ (অর্ডার/রেফার) দেখে নিন।
        {s && (s.limit > 0 ? <> বর্তমানে এক ডিভাইসে সর্বোচ্চ <b>{bn(s.limit)}টি</b> অ্যাকাউন্ট খোলা যায়।</> : <> এখন এক ডিভাইসে অ্যাকাউন্টের সীমা নেই (শুধু তালিকা) — সীমা দিতে <code>.env</code> এ <code>MAX_ACCOUNTS_PER_DEVICE=3</code> দিন।</>)}
      </p>

      {s && (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {([["ট্র্যাক করা " + (by === "ip" ? "IP" : "ডিভাইস"), s.tracked, ""], ["সন্দেহজনক গ্রুপ", s.suspicious, s.suspicious ? "text-[var(--gold)]" : ""], ["এগুলোর অ্যাকাউন্ট", s.accounts, ""], ["এর মধ্যে ব্লক", s.blocked, s.blocked ? "text-[var(--red)]" : ""]] as const).map(([t, v, c]) => (
            <div key={t} className="card p-4"><p className="muted text-xs">{t}</p><p className={`mt-1 text-2xl font-extrabold ${c}`}>{bn(v)}</p></div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {([["device", "📱 ডিভাইস অনুযায়ী"], ["ip", "🌐 IP অনুযায়ী (কম নির্ভরযোগ্য)"]] as const).map(([k, l]) => <button key={k} onClick={() => setBy(k)} className={`chip ${by === k ? "chip-on" : ""}`}>{l}</button>)}
        <span className="muted ml-2 text-xs">কমপক্ষে</span>
        {[2, 3, 5].map((n) => <button key={n} onClick={() => setMin(n)} className={`chip !py-1 ${min === n ? "chip-on" : ""}`}>{bn(n)}টি অ্যাকাউন্ট</button>)}
        <input className="input max-w-xs" placeholder="আইডি / নাম / ফোন / ডিভাইস কোড" value={q} onChange={(e) => setQ(e.target.value)} aria-label="খুঁজুন" />
      </div>
      {err && <p className="mt-3 text-sm text-[var(--red)]">{err}</p>}

      <div className="mt-4 space-y-4">
        {d?.groups.map((g) => (
          <section key={g.key} className={`card p-4 ${g.accounts >= 3 ? "border-red-400/40" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge b-violet">{by === "ip" ? "IP" : "ডিভাইস"} #{g.short}</span>
              <b className={g.accounts >= 3 ? "text-[var(--red)]" : "text-[var(--gold)]"}>{bn(g.accounts)}টি অ্যাকাউন্ট</b>
              {g.blocked > 0 && <span className="badge b-red">{bn(g.blocked)}টি ব্লক</span>}
              <span className="muted text-xs">প্রথম {fdate(g.first_seen)} · শেষ {fdate(g.last_seen)}</span>
              {g.blocked < g.accounts && (
                <span className="ml-auto flex flex-wrap gap-2">
                  <button className="btn btn-sm" onClick={() => setPending({ kind: "group", g, keepOldest: true })} title="সবচেয়ে পুরনো অ্যাকাউন্টটি আসল ধরে রেখে বাকিগুলো ব্লক">পুরনোটি রেখে বাকি ব্লক</button>
                  <button className="btn btn-danger btn-sm" onClick={() => setPending({ kind: "group", g, keepOldest: false })}>সব ব্লক</button>
                </span>
              )}
            </div>
            <div className="table-wrap mt-3">
              <table className="tbl"><thead><tr><th>আইডি</th><th>নাম</th><th>ফোন</th><th>ডিভাইস</th><th>যোগদান</th><th>লগইন</th><th>শেষ দেখা</th><th>অবস্থা</th></tr></thead><tbody>
                {g.users.map((a) => (
                  <tr key={a.id} className={a.is_blocked ? "opacity-60" : ""}>
                    <td><span className="badge b-violet">{a.id}</span></td><td>{a.name}</td><td>{a.phone}</td><td className="text-xs">{a.device}</td>
                    <td className="muted whitespace-nowrap text-xs">{fdate(a.joined)}</td><td>{bn(a.logins)}</td><td className="muted whitespace-nowrap text-xs">{fdate(a.last_seen)}</td>
                    <td>
                      {a.is_blocked
                        ? <div className="flex flex-col items-start gap-1"><span className="badge b-red">🚫 ব্লক</span>{a.blocked_reason && <span className="max-w-48 text-xs text-[var(--red)]">কারণ: {a.blocked_reason}</span>}<button className="btn btn-sm" onClick={() => unblock(a)}>✓ আনব্লক</button></div>
                        : <button className="btn btn-danger btn-sm" onClick={() => setPending({ kind: "user", acc: a })}>ব্লক করুন</button>}
                    </td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          </section>
        ))}
        {d && !d.groups.length && <div className="card p-8 text-center"><p className="text-3xl">✅</p><p className="muted mt-2">কমপক্ষে {bn(min)}টি অ্যাকাউন্টওয়ালা কোনো {by === "ip" ? "IP" : "ডিভাইস"} নেই।</p></div>}
        {!d && !err && <p className="muted">লোড হচ্ছে…</p>}
      </div>

      {pending && (
        <BlockModal
          title={pending.kind === "user" ? `${pending.acc.name} (${pending.acc.id}) কে ব্লক করবেন?` : pending.keepOldest ? `সবচেয়ে পুরনোটি রেখে বাকি ${bn(pending.g.accounts - 1)}টি ব্লক করবেন?` : `এই ${bn(pending.g.accounts)}টি অ্যাকাউন্টই ব্লক করবেন?`}
          note={pending.kind === "group" ? "ব্লক করলে সঙ্গে সঙ্গে সবাই লগআউট হবে এবং তাদের পণ্য সাইটে আর দেখাবে না।" : "ব্লক করলে সঙ্গে সঙ্গে লগআউট হবে এবং তার পণ্য সাইটে আর দেখাবে না।"}
          onConfirm={confirm} onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
