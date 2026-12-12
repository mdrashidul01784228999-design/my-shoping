"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del } from "@/lib/client";
import { toast } from "@/lib/toast";
import { bn, fdate } from "@/lib/format";

type Comment = {
  id: number;
  body?: string;
  comment?: string;
  text?: string;
  rating?: number | null;
  created_at?: string;
  user?: { id?: string; name?: string } | null;
  user_name?: string;
  product?: { id?: number; name?: string; slug?: string } | null;
  product_name?: string;
};

/** অ্যাডমিন: সব কমেন্ট/রিভিউ দেখা ও মুছে ফেলা */
export default function CommentsTab() {
  const [list, setList] = useState<Comment[]>([]);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api("/admin/comments", { silent: true });
      setList((r?.comments ?? r?.data ?? (Array.isArray(r) ? r : [])) as Comment[]);
      setErr("");
    } catch (e) {
      setErr((e as Error).message || "কমেন্ট লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (c: Comment) => {
    if (!window.confirm("এই কমেন্টটি মুছে ফেলবেন?")) return;
    try {
      await del(`/admin/comments/${c.id}`);
      setList((l) => l.filter((x) => x.id !== c.id));
      toast.success("কমেন্ট মুছে ফেলা হয়েছে");
    } catch (e) {
      toast.error((e as Error).message || "মুছতে ব্যর্থ");
    }
  };

  const text = (c: Comment) => c.body ?? c.comment ?? c.text ?? "";
  const who = (c: Comment) => c.user?.name ?? c.user_name ?? "অজানা";
  const prod = (c: Comment) => c.product?.name ?? c.product_name ?? "";
  const shown = list.filter((c) => {
    const s = q.trim().toLowerCase();
    return !s || `${text(c)} ${who(c)} ${prod(c)}`.toLowerCase().includes(s);
  });

  return (
    <div>
      <h1 className="text-2xl font-extrabold">কমেন্ট ও রিভিউ</h1>
      <p className="muted mt-1 text-sm">মোট {bn(list.length)}টি কমেন্ট</p>

      <input className="input mt-4 max-w-sm" placeholder="খুঁজুন — নাম, পণ্য বা কমেন্ট…" value={q} onChange={(e) => setQ(e.target.value)} />

      {err && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 p-2 text-sm text-[var(--red)]" role="alert">{err}</p>}
      {loading && <p className="muted mt-4 text-sm">লোড হচ্ছে…</p>}

      <div className="mt-4 space-y-3">
        {shown.map((c) => (
          <div key={c.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge b-gray">👤 {who(c)}</span>
              {prod(c) && <span className="badge b-gray">📦 {prod(c)}</span>}
              {c.rating ? <span className="badge b-gray">⭐ {bn(c.rating)}</span> : null}
              {c.created_at && <span className="muted text-xs">{fdate(c.created_at)}</span>}
              <button type="button" className="btn btn-sm btn-ghost ml-auto" onClick={() => remove(c)}>🗑 মুছুন</button>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{text(c)}</p>
          </div>
        ))}
        {!loading && !shown.length && !err && <div className="card p-8 text-center"><p className="text-3xl">💬</p><p className="muted mt-2">কোনো কমেন্ট নেই।</p></div>}
      </div>
    </div>
  );
}
