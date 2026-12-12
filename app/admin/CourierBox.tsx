"use client";

import { useEffect, useRef, useState } from "react";
import { api, put } from "@/lib/client";
import { toast } from "@/lib/toast";

type Info = { courier: { name: string | null; phone: string | null; lat: number | null; lng: number | null; age: number | null } | null; eta_min: number | null; live: boolean };

/** অর্ডারের কুরিয়ার: নাম/ফোন/ETA সেভ + "আমার লোকেশন লাইভ শেয়ার" (রাইডার নিজের ফোনে অ্যাডমিন খুলে চালু করলে প্রতি ৬ সেকেন্ডে লোকেশন যায়) */
export default function CourierBox({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [eta, setEta] = useState("");
  const [sharing, setSharing] = useState(false);
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const watch = useRef<number | null>(null);
  const last = useRef(0);
  const form = useRef({ name: "", phone: "", eta: "" });
  form.current = { name, phone, eta };

  const load = async () => {
    try {
      const r = await api<Info>(`/admin/orders/${id}/courier`, { silent: true });
      setInfo(r);
      if (!name && r.courier?.name) setName(r.courier.name);
      if (!phone && r.courier?.phone) setPhone(r.courier.phone);
      if (!eta && r.eta_min != null) setEta(String(r.eta_min));
    } catch { /* অর্ডারে এখনো কিছু নেই */ }
  };
  useEffect(() => { if (open) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);

  const body = (extra: Record<string, unknown> = {}) => ({
    name: form.current.name.trim() || undefined, phone: form.current.phone.trim() || undefined,
    eta_min: form.current.eta !== "" && !Number.isNaN(Number(form.current.eta)) ? Math.max(0, Math.round(Number(form.current.eta))) : undefined, ...extra,
  });
  const save = async () => {
    setBusy(true);
    try { await put(`/admin/orders/${id}/courier`, body()); toast.success("কুরিয়ারের তথ্য সেভ হয়েছে"); await load(); } catch { /* টোস্টে দেখানো হয়েছে */ } finally { setBusy(false); }
  };
  const stop = () => {
    if (watch.current !== null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; }
    setSharing(false);
  };
  const start = () => {
    if (!navigator.geolocation) { toast.error("এই ব্রাউজারে লোকেশন নেই"); return; }
    setSharing(true);
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now(); if (now - last.current < 6000) return; last.current = now;
        put(`/admin/orders/${id}/courier`, body({ lat: p.coords.latitude, lng: p.coords.longitude }), { silent: true }).catch(() => {});
      },
      () => { toast.error("লোকেশন পাওয়া যায়নি — GPS/পারমিশন দিন"); stop(); },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    );
  };
  const finish = async () => { stop(); try { await put(`/admin/orders/${id}/courier`, { stop: true }, { silent: true }); toast.success("লাইভ শেয়ার বন্ধ"); await load(); } catch { /* ignore */ } };
  useEffect(() => () => { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); }, []);

  return (
    <div className="mt-3 border-t border-[var(--line)] pt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="btn btn-sm btn-ghost">🛵 কুরিয়ার / লাইভ ট্র্যাকিং {info?.live || sharing ? "🟢" : ""} {open ? "▲" : "▼"}</button>
      {open && (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <input className="input" placeholder="কুরিয়ারের নাম" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <input className="input" placeholder="ফোন" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          <input className="input" placeholder="ETA (মিনিট)" inputMode="numeric" value={eta} onChange={(e) => setEta(e.target.value.replace(/\D/g, ""))} maxLength={4} />
          <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
            <button type="button" className="btn btn-sm" disabled={busy} onClick={save}>💾 সেভ</button>
            {!sharing ? <button type="button" className="btn btn-sm btn-gold" onClick={start}>📡 আমার লোকেশন লাইভ শেয়ার করুন</button>
              : <button type="button" className="btn btn-sm btn-danger" onClick={finish}>⏹ শেয়ার বন্ধ করুন</button>}
            <span className="muted text-xs">{sharing ? "🟢 লোকেশন যাচ্ছে (এই পেজ খোলা রাখুন)" : info?.live ? `🟢 শেষ আপডেট ${info.courier?.age ?? 0} সেকেন্ড আগে` : "লাইভ লোকেশন বন্ধ"}</span>
          </div>
        </div>
      )}
    </div>
  );
}
