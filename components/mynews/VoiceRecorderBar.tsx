"use client";

import { useEffect, useRef, useState } from "react";
import { fmtDur } from "@/lib/mynews";

/**
 * মেসেঞ্জারের ভয়েস রেকর্ড বার: 🗑️ বাতিল · ● টাইমার · লাইভ ওয়েভ · ➤ পাঠান।
 * খুললেই মাইক চালু হয় (ব্রাউজার অনুমতি চাইবে); সর্বোচ্চ ৩ মিনিট — শেষ হলে নিজে থেমে যায় (পাঠানো পাঠকের হাতে)।
 * বন্ধ হলে/পেজ ছাড়লে মাইক নিজে থেকে বন্ধ হয়। ফরম্যাট: আগে AAC/MP4 (সব ফোনে বাজে), না থাকলে WebM/Ogg Opus।
 */
export type VoiceResult = { blob: Blob; ms: number; mime: string };
const BARS = 30;
const MIMES = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];

const micMsg = (e: unknown) => {
  const n = (e as { name?: string })?.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "মাইক্রোফোনের অনুমতি দিন — ব্রাউজারের অ্যাড্রেস বারের 🔒 আইকন থেকে মাইক “অনুমতি” করে আবার চেষ্টা করুন";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "মাইক্রোফোন পাওয়া যায়নি";
  if (n === "NotReadableError") return "মাইক্রোফোন অন্য অ্যাপ ব্যবহার করছে — সেটি বন্ধ করে আবার চেষ্টা করুন";
  return "রেকর্ড শুরু করা যায়নি — আবার চেষ্টা করুন";
};

export default function VoiceRecorderBar({ sending, max = 180000, onDone, onCancel, onError }: {
  sending?: boolean; max?: number; onDone: (r: VoiceResult) => void; onCancel: () => void; onError: (m: string) => void;
}) {
  const [phase, setPhase] = useState<"ask" | "rec">("ask");
  const [ms, setMs] = useState(0);
  const [lv, setLv] = useState<number[]>(() => Array(BARS).fill(0));
  const cb = useRef({ onDone, onCancel, onError });
  cb.current = { onDone, onCancel, onError };
  const S = useRef<{ stream?: MediaStream; rec?: MediaRecorder; chunks: Blob[]; t0: number; timer?: number; raf?: number; ctx?: AudioContext; mime: string; dead: boolean; done: boolean }>({ chunks: [], t0: 0, mime: "", dead: false, done: false });

  const cleanup = () => {
    const s = S.current;
    if (s.timer) clearInterval(s.timer);
    if (s.raf) cancelAnimationFrame(s.raf);
    s.stream?.getTracks().forEach((t) => t.stop());
    s.ctx?.close().catch(() => {});
    s.stream = undefined; s.ctx = undefined; s.timer = undefined; s.raf = undefined;
  };

  const finish = () => {
    const s = S.current;
    if (s.done || !s.rec) return;
    s.done = true;
    if (s.timer) clearInterval(s.timer);
    const dur = Date.now() - s.t0;
    s.rec.onstop = () => {
      const blob = new Blob(s.chunks, { type: s.mime });
      cleanup();
      if (dur < 700 || blob.size < 200) cb.current.onError("ভয়েস খুব ছোট — একটু বেশি সময় ধরে রেকর্ড করুন");
      else cb.current.onDone({ blob, ms: dur, mime: s.mime });
    };
    try { s.rec.stop(); } catch { cleanup(); cb.current.onError("রেকর্ড শেষ করা যায়নি"); }
  };

  const cancel = () => {
    const s = S.current;
    s.done = true; s.dead = true;
    try { if (s.rec && s.rec.state !== "inactive") { s.rec.onstop = null; s.rec.stop(); } } catch { /* ignore */ }
    cleanup();
    cb.current.onCancel();
  };

  useEffect(() => {
    const s = S.current;
    s.dead = false; s.done = false; s.chunks = [];
    (async () => {
      if (!window.isSecureContext) { cb.current.onError("ভয়েস রেকর্ডের জন্য নিরাপদ সংযোগ (https) লাগে"); return; }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { cb.current.onError("এই ব্রাউজারে ভয়েস রেকর্ড চলে না — Chrome বা Safari-র নতুন সংস্করণ ব্যবহার করুন"); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (s.dead) { stream.getTracks().forEach((t) => t.stop()); return; }
        s.stream = stream;
        const mime = MIMES.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? "";
        const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
        s.rec = rec; s.mime = rec.mimeType || mime || "audio/webm";
        rec.ondataavailable = (e) => { if (e.data.size) s.chunks.push(e.data); };
        rec.start(250);
        s.t0 = Date.now(); setPhase("rec");
        s.timer = window.setInterval(() => { const m = Date.now() - s.t0; setMs(m); if (m >= max) finish(); }, 100);
        // লাইভ ওয়েভ (শব্দের উচ্চতা) — না চললেও রেকর্ডে সমস্যা নেই
        try {
          const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AC) {
            const ctx = new AC(); s.ctx = ctx;
            const an = ctx.createAnalyser(); an.fftSize = 64;
            ctx.createMediaStreamSource(stream).connect(an);
            const buf = new Uint8Array(an.frequencyBinCount); let last = 0;
            const tick = (ts: number) => {
              s.raf = requestAnimationFrame(tick);
              if (ts - last < 90) return; last = ts;
              an.getByteTimeDomainData(buf);
              let sum = 0; for (const v of buf) { const d = (v - 128) / 128; sum += d * d; }
              const level = Math.min(1, Math.sqrt(sum / buf.length) * 6);
              setLv((a) => [...a.slice(1), level]);
            };
            s.raf = requestAnimationFrame(tick);
          }
        } catch { /* ওয়েভ ছাড়াই চলবে */ }
      } catch (e) { if (!s.dead) cb.current.onError(micMsg(e)); }
    })();
    return () => {
      s.dead = true;
      try { if (s.rec && s.rec.state !== "inactive") { s.rec.onstop = null; s.rec.stop(); } } catch { /* ignore */ }
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = Math.max(0, max - ms);
  return (
    <div className="mn-chat-form mn-recbar" role="group" aria-label="ভয়েস রেকর্ড">
      <button type="button" className="mn-ic" onClick={cancel} disabled={sending} aria-label="রেকর্ড বাতিল" title="বাতিল">🗑️</button>
      {phase === "ask" ? (
        <p className="mn-rec-ask">🎤 মাইক্রোফোন চালু হচ্ছে… ব্রাউজার অনুমতি চাইলে “অনুমতি দিন” চাপুন</p>
      ) : (
        <>
          <span className="mn-recdot" aria-hidden />
          <b className="mn-rec-time" aria-live="off">{fmtDur(ms)}</b>
          <span className="mn-recwave" aria-hidden>{lv.map((v, i) => <i key={i} style={{ height: `${Math.round(14 + v * 86)}%` }} />)}</span>
          {left <= 15000 && <small className="mn-rec-left">{Math.ceil(left / 1000)}s</small>}
        </>
      )}
      <button type="button" className="mn-ic send" onClick={finish} disabled={phase !== "rec" || sending} aria-label="ভয়েস পাঠান" title="পাঠান">{sending ? "…" : "➤"}</button>
    </div>
  );
}
