"use client";

import { useState } from "react";
import { api, post } from "@/lib/client";
import { toast } from "@/lib/toast";

export default function ImportTab() {
  const [json, setJson] = useState("");
  const [replace, setReplace] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async () => {
    try {
      const r = await post(`/import?replace=${replace ? 1 : 0}`, JSON.parse(json));
      setMsg(`✅ ${r.shops} দোকান, ${r.products} পণ্য ইমপোর্ট হয়েছে`); setJson(""); toast.success("ইমপোর্ট সম্পন্ন হয়েছে");
    } catch (e) { setMsg("❌ " + (e instanceof SyntaxError ? "JSON ভুল আছে" : (e as Error).message)); }
  };
  const upload = async (f: File) => {
    try { const fd = new FormData(); fd.append("file", f); const r = await api<{ url: string }>("/admin/upload", { method: "POST", body: fd }); setMsg("✅ ছবির লিংক: " + r.url); toast.success("ছবি আপলোড হয়েছে"); } catch (e) { setMsg("❌ " + (e as Error).message); }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold">JSON ইমপোর্ট ও ছবি আপলোড</h1>
      <div className="card mt-4 p-5">
        <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={10} spellCheck={false} className="input font-mono text-xs"
          placeholder='[{"name":"DEMO","style":"fashion","products":[{"name":"জ্যাকেট","price":3200}]}]' />
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />আগের সব মুছে ফেলুন</label>
          <button onClick={run} className="btn">ইমপোর্ট</button>
          <label className="btn btn-ghost cursor-pointer">ছবি আপলোড<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
        </div>
        {msg && <p className="mt-3 break-all text-sm">{msg}</p>}
        <p className="muted mt-3 text-xs">⚠️ &quot;আগের সব মুছে ফেলুন&quot; চাপলে সব দোকান ও পণ্য মুছে নতুন করে বসবে।</p>
      </div>
    </div>
  );
}
