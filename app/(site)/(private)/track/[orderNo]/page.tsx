"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LiveMap from "@/components/LiveMap";
import { useAuth } from "@/components/Providers";
import { api, post } from "@/lib/client";
import { ORDER_STATUS } from "@/lib/format";
import { toast } from "@/lib/toast";

type Track = {
  order_no: string; status: string; eta_min: number | null; live: boolean; address: string; now: number;
  courier: { name: string | null; phone: string | null; lat: number | null; lng: number | null; at: number | null; age: number | null } | null;
  dest: { lat: number; lng: number; address: string } | null;
};
const STEPS: [string, string][] = [["pending", "অর্ডার হয়েছে"], ["confirmed", "কনফার্মড"], ["shipped", "পথে আছে"], ["completed", "পৌঁছেছে"]];

/** অর্ডার লাইভ ট্র্যাকিং: ৫ সেকেন্ডে একবার সার্ভার থেকে কুরিয়ারের অবস্থান আনে (ট্যাব দেখা গেলে) */
export default function TrackPage() {
  const { orderNo } = useParams<{ orderNo: string }>();
  const { user, loading } = useAuth();
  const [t, setT] = useState<Track | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);

  const load = useCallback(async () => {
    try { const r = await api<Track>(`/my/orders/${encodeURIComponent(orderNo)}/track`, { silent: true }); if (alive.current) { setT(r); setErr(""); } }
    catch (e) { if (alive.current) setErr((e as Error).message || "লোড করা যায়নি"); }
  }, [orderNo]);

  useEffect(() => {
    alive.current = true;
    if (!user) return;
    load();
    const id = setInterval(() => { if (document.visibilityState === "visible") load(); }, 5000);
    const vis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive.current = false; clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [user, load]);

  const shareDest = () => {
    if (!navigator.geolocation) { toast.error("আপনার ব্রাউজার লোকেশন সাপোর্ট করে না"); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        try { await post(`/my/orders/${encodeURIComponent(orderNo)}/location`, { lat: p.coords.latitude, lng: p.coords.longitude }); toast.success("ডেলিভারি পয়েন্ট সেভ হয়েছে 📍"); await load(); }
        catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
      },
      () => { setBusy(false); toast.error("লোকেশন পাওয়া যায়নি — ফোনে লোকেশন/GPS পারমিশন দিন"); },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  if (loading) return <p className="muted">লোড হচ্ছে…</p>;
  if (!user) return (
    <div className="card mx-auto max-w-md p-8 text-center"><p className="muted">অর্ডার ট্র্যাক করতে লগইন করুন</p>
      <Link className="btn btn-gold mt-4" href={`/login?next=/track/${orderNo}`}>লগইন</Link></div>
  );

  const st = t?.status ?? "";
  const stepIdx = st === "cancelled" ? -1 : STEPS.findIndex(([k]) => k === st);
  const c = t?.courier, pos = c && c.lat != null && c.lng != null ? { lat: c.lat, lng: c.lng } : null;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/account?tab=orders" className="muted text-sm">← আমার অর্ডার</Link>
      <h1 className="mt-2 text-2xl font-extrabold">📍 লাইভ ট্র্যাকিং</h1>
      <p className="muted text-sm">অর্ডার <b className="text-[var(--text)]">{orderNo}</b></p>

      {err && !t && <div className="card mt-4 p-5 text-sm text-[var(--red)]">{err}</div>}
      {!t && !err && <div className="card mt-4 h-40 animate-pulse" />}

      {t && (
        <>
          <div className="card mt-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`badge ${ORDER_STATUS[st]?.cls ?? ""}`}>{ORDER_STATUS[st]?.label ?? st}</span>
              {t.eta_min != null && (st === "confirmed" || st === "shipped") && <span className="badge b-green">⏱ আনুমানিক {t.eta_min} মিনিট</span>}
            </div>
            {st === "cancelled" ? <p className="mt-3 text-sm text-[var(--red)]">এই অর্ডার বাতিল হয়েছে।</p> : (
              <ol className="mt-4 grid grid-cols-4 gap-1 text-center text-[11px]">
                {STEPS.map(([k, l], i) => (
                  <li key={k} className={i <= stepIdx ? "font-bold text-[var(--gold-2)]" : "muted"}>
                    <span className={`mx-auto mb-1 grid h-7 w-7 place-items-center rounded-full border ${i <= stepIdx ? "border-[var(--gold)] bg-[var(--gold)] text-white" : "border-[var(--line)]"}`}>{i < stepIdx ? "✓" : i + 1}</span>{l}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="mt-4">
            <LiveMap courier={pos} dest={t.dest} className="h-[320px] sm:h-[380px]" />
            <p className="muted mt-2 text-xs">
              {t.live && c?.age != null ? <>🟢 লাইভ · {c.age < 10 ? "এইমাত্র" : `${c.age} সেকেন্ড আগে`} আপডেট</>
                : st === "shipped" || st === "confirmed" ? "⏳ কুরিয়ারের লাইভ লোকেশন এখনো আসেনি — এলে নিজে থেকেই দেখা যাবে" : "লাইভ ট্র্যাকিং শুধু চলমান অর্ডারে দেখা যায়"}
            </p>
          </div>

          {c && (c.name || c.phone) && (
            <div className="card mt-4 flex items-center justify-between gap-3 p-4">
              <div className="min-w-0"><p className="muted text-xs">আপনার কুরিয়ার</p><p className="truncate font-bold">🛵 {c.name || "কুরিয়ার"}</p>{c.phone && <p className="text-sm">{c.phone}</p>}</div>
              {c.phone && <a href={`tel:${c.phone}`} className="btn btn-gold btn-sm shrink-0">📞 কল করুন</a>}
            </div>
          )}

          {st !== "completed" && st !== "cancelled" && (
            <div className="card mt-4 p-4">
              <p className="text-sm font-semibold">📍 ডেলিভারি পয়েন্ট</p>
              <p className="muted mt-0.5 text-xs">{t.address}</p>
              <button onClick={shareDest} disabled={busy} className="btn btn-sm mt-3">{busy ? "লোকেশন নেওয়া হচ্ছে…" : t.dest ? "আমার বর্তমান লোকেশন দিয়ে বদলান" : "আমার বর্তমান লোকেশন দিন"}</button>
              <p className="muted mt-2 text-[11px]">এতে কুরিয়ার আপনাকে সহজে খুঁজে পাবে। লোকেশন শুধু এই অর্ডারের জন্য সেভ হয়।</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
