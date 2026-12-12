"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fmtDur } from "@/lib/mynews";

/** মেসেঞ্জারের ভয়েস বাবল: ▶/⏸ · ওয়েভে ট্যাপ করে এগোনো/পেছানো · ১×/১.৫×/২× গতি · একসাথে একটাই বাজে */
const BARS = 30;
export default function VoiceMsg({ id, src, ms, mine }: { id: number; src: string; ms: number; mine: boolean }) {
  const a = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(ms / 1000);
  const [rate, setRate] = useState(1);
  const [bad, setBad] = useState(false);
  const bars = useMemo(() => Array.from({ length: BARS }, (_, i) => 0.28 + 0.72 * Math.abs(Math.sin(id * 1.7 + i * 0.83) * Math.cos(i * 0.41 + id * 0.3))), [id]);

  // অন্য ভয়েস চালু হলে এটা থামে
  useEffect(() => {
    const f = (e: Event) => { if ((e as CustomEvent<number>).detail !== id) a.current?.pause(); };
    window.addEventListener("mn:voice", f);
    return () => window.removeEventListener("mn:voice", f);
  }, [id]);

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = a.current; if (!el) return;
    if (el.paused) {
      window.dispatchEvent(new CustomEvent("mn:voice", { detail: id }));
      try { el.playbackRate = rate; await el.play(); setBad(false); } catch { setBad(true); }
    } else el.pause();
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = a.current; if (!el || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    try { el.currentTime = x * dur; setT(x * dur); } catch { /* কিছু ফরম্যাটে এগোনো যায় না */ }
  };
  const cycle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const n = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(n); if (a.current) a.current.playbackRate = n;
  };
  const pct = dur > 0 ? Math.min(1, t / dur) : 0;

  return (
    <div className={`mn-voice ${mine ? "me" : ""}`}>
      <audio
        ref={a} src={src} preload="metadata"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setT(0); }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (!(ms > 0) && Number.isFinite(d) && d > 0) setDur(d); }}
        onError={() => setBad(true)}
      />
      <button type="button" className="mn-vplay" onClick={toggle} aria-label={playing ? "ভয়েস থামান" : "ভয়েস চালান"}>{playing ? "⏸" : "▶"}</button>
      <div className="mn-vwave" role="slider" tabIndex={0} aria-label="ভয়েসের অবস্থান" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(t)} onClick={seek}>
        {bars.map((h, i) => <i key={i} className={i / BARS < pct ? "on" : ""} style={{ height: `${Math.round(h * 100)}%` }} />)}
      </div>
      <span className="mn-vmeta">{fmtDur((playing || t > 0 ? t : dur) * 1000)}</span>
      <button type="button" className="mn-vrate" onClick={cycle} aria-label="চালানোর গতি" title="গতি বদলান">{rate === 1 ? "১×" : rate === 1.5 ? "১.৫×" : "২×"}</button>
      {bad && <a className="mn-vbad" href={src} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>⚠️ এই ডিভাইসে বাজছে না — ফাইল খুলুন</a>}
    </div>
  );
}
