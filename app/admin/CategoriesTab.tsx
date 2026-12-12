"use client";

import { useCallback, useEffect, useState } from "react";
import { api, del, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import type { Category } from "@/lib/product";

export default function CategoriesTab() {
  const [list, setList] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🏷️");
  const [msg, setMsg] = useState("");

  const load = useCallback(() => { api("/categories").then((r) => setList(r.categories)).catch((e) => setMsg(e.message)); }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    try { await post("/categories", { name, icon }); setName(""); load(); toast.success("ক্যাটাগরি যোগ হয়েছে"); } catch (x) { setMsg("❌ " + (x as Error).message); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">ক্যাটাগরি</h1>
      <form onSubmit={add} className="card mt-4 flex flex-wrap items-end gap-3 p-4">
        <div><label className="label">আইকন (ইমোজি)</label><input className="input !w-20 text-center text-lg" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} /></div>
        <div className="min-w-48 flex-1"><label className="label">ক্যাটাগরির নাম</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} placeholder="যেমন: মোবাইল এক্সেসরিজ" /></div>
        <button className="btn btn-gold">➕ যোগ করুন</button>
      </form>
      {msg && <p className="mt-3 text-sm text-[var(--red)]">{msg}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <div key={c.id} className="card flex items-center justify-between p-4">
            <div><span className="mr-2 text-2xl">{c.icon}</span><b>{c.name}</b><p className="muted text-xs">{c.count ?? 0}টি পণ্য · /category/{c.id}</p></div>
            <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm(`"${c.name}" মুছবেন? (পণ্য মুছবে না, শুধু ক্যাটাগরি খালি হবে)`)) { try { await del(`/categories/${c.id}`); load(); toast.success("ক্যাটাগরি মুছে ফেলা হয়েছে"); } catch (e) { setMsg((e as Error).message); } } }}>মুছুন</button>
          </div>
        ))}
      </div>
    </div>
  );
}
