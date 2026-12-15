"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";

type Msg = { id: number; name: string; email?: string | null; phone?: string | null; message: string; created_at?: string | null };

/** অ্যাডমিন: যোগাযোগ ফর্মে (/contact-us) আসা মেসেজ দেখা ও মুছে ফেলা */
export default function ContactTab() {
  const [list, setList] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api<{ messages: Msg[] }>("/admin/contact", { silent: true });
      setList(r?.messages ?? []);
      setErr("");
    } catch (e) {
      setErr((e as Error).message || "মেসেজ লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (m: Msg) => {
    if (!window.confirm("এই মেসেজটি মুছে ফেলবেন?")) return;
    try {
      await del(`/admin/contact/${m.id}`);
      setList((l) => l.filter((x) => x.id !== m.id));
      toast.success("মুছে ফেলা হয়েছে");
    } catch (e) {
      toast.error((e as Error).message || "মুছতে ব্যর্থ");
    }
  };

  const shown = list.filter((m) => {
    const s = q.trim().toLowerCase();
    return !s || `${m.name} ${m.email ?? ""} ${m.phone ?? ""} ${m.message}`.toLowerCase().includes(s);
  });

  return (
    <div>
      <h1 className="text-2xl font-extrabold">📬 যোগাযোগ মেসেজ</h1>
      <p className="muted mt-1 text-sm">মোট {bn(list.length)}টি মেসেজ</p>
      <input className="input mt-4 max-w-sm" placeholder="খুঁজুন — নাম, ইমেইল বা মেসেজ…" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}
      <div className="mt-4 space-y-3">
        {shown.map((m) => (
          <div key={m.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge b-gray">👤 {m.name}</span>
              {m.email && <a className="badge b-gray" href={`mailto:${m.email}`}>✉️ {m.email}</a>}
              {m.phone && <a className="badge b-gray" href={`tel:${m.phone}`}>📞 {m.phone}</a>}
              {m.created_at && <span className="muted text-xs">{fdate(m.created_at)}</span>}
              <button type="button" className="btn btn-sm btn-ghost ml-auto" onClick={() => remove(m)}>🗑 মুছুন</button>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
          </div>
        ))}
        {!loading && !shown.length && !err && <div className="card p-8 text-center"><p className="text-3xl">📬</p><p className="muted mt-2">কোনো মেসেজ নেই।</p></div>}
      </div>
    </div>
  );
}
