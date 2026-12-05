"use client";

import { useEffect, useRef, useState } from "react";
import type { ToastData } from "@/lib/toast";

type Item = ToastData & { id: number };
const ICON = { success: "✅", error: "⚠️", info: "ℹ️" } as const;

/** স্ক্রিনের উপরে ডানে টোস্ট বার্তা। এরর টোস্টে "বিস্তারিত দেখুন" চাপলে API কেন ফেইল করল তা দেখা যায় */
export default function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const openRef = useRef<number | null>(null);
  const seq = useRef(0);
  const last = useRef({ k: "", t: 0 });
  const [copied, setCopied] = useState<number | null>(null);

  const toggle = (id: number) => { const n = openRef.current === id ? null : id; openRef.current = n; setOpen(n); };
  const close = (id: number) => { setItems((p) => p.filter((x) => x.id !== id)); if (openRef.current === id) { openRef.current = null; setOpen(null); } };

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<ToastData>).detail;
      if (!d?.title) return;
      const key = `${d.kind}|${d.title}|${d.detail ?? ""}`, now = Date.now();
      if (last.current.k === key && now - last.current.t < 3000) return; // একই বার্তা বারবার নয়
      last.current = { k: key, t: now };
      const id = ++seq.current;
      setItems((p) => [...p.slice(-3), { ...d, id }]);
      const ms = d.ms ?? (d.kind === "error" ? (d.detail ? 15000 : 7000) : 3500);
      setTimeout(() => { if (openRef.current !== id) setItems((p) => p.filter((x) => x.id !== id)); }, ms); // খুলে পড়ার সময় নিজে বন্ধ হয় না
    };
    window.addEventListener("ms-toast", on);
    return () => window.removeEventListener("ms-toast", on);
  }, []);

  if (!items.length) return null;
  return (
    <div className="fixed right-3 top-[max(.75rem,env(safe-area-inset-top))] z-[100] flex w-[min(94vw,400px)] flex-col gap-2" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === "error" ? "alert" : "status"}>
          <span className="text-lg leading-6">{ICON[t.kind]}</span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold leading-6">{t.title}</p>
            {t.detail && (
              <>
                <button type="button" className="mt-0.5 text-xs underline opacity-80 hover:opacity-100" onClick={() => toggle(t.id)}>
                  {open === t.id ? "বিস্তারিত লুকান" : "কেন এরর? বিস্তারিত দেখুন"}
                </button>
                {open === t.id && (
                  <>
                    <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-black/50 p-2 text-[11px] leading-4 text-slate-200">{t.detail}</pre>
                    <button type="button" className="mt-1 text-xs underline opacity-80 hover:opacity-100"
                      onClick={() => { navigator.clipboard?.writeText(t.detail ?? "").then(() => setCopied(t.id)).catch(() => {}); }}>
                      {copied === t.id ? "কপি হয়েছে ✓" : "কপি করুন"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          <button type="button" onClick={() => close(t.id)} aria-label="বন্ধ করুন" className="opacity-60 hover:opacity-100">✕</button>
        </div>
      ))}
    </div>
  );
}
