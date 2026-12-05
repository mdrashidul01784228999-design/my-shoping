/** মাইনিউজের সাউন্ড ও ভাইব্রেশন — কোনো ফাইল লাগে না (ব্রাউজারেই তৈরি হয়)। চালু/বন্ধ localStorage এ সেভ থাকে */
export type Snd = "send" | "recv" | "notify" | "pop" | "sub";
const KEY = "mn-sound";
let ctx: AudioContext | null = null;

export const soundOn = (): boolean => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
export const setSoundOn = (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ } window.dispatchEvent(new Event("mn:sound")); };

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
/** ব্রাউজারের অটোপ্লে-ব্লক খুলতে প্রথম ট্যাপে ডাকা হয় */
export const unlockSound = () => { ac(); };

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.16) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}

export function play(k: Snd) {
  if (!soundOn()) return;
  try {
    if (k === "send") { tone(660, 0, 0.09, "triangle"); tone(990, 0.07, 0.11, "triangle"); }
    else if (k === "recv") { tone(988, 0, 0.12); tone(1319, 0.1, 0.2); }
    else if (k === "notify") { tone(784, 0, 0.12); tone(988, 0.12, 0.12); tone(1319, 0.24, 0.24); }
    else if (k === "pop") { tone(520, 0, 0.07, "triangle", 0.12); tone(820, 0.045, 0.09, "triangle", 0.1); }
    else if (k === "sub") { tone(523, 0, 0.1); tone(659, 0.09, 0.1); tone(784, 0.18, 0.2); }
  } catch { /* ignore */ }
}

/** মোবাইলে হালকা ভাইব্রেশন (সাপোর্ট থাকলে) */
export const buzz = (ms = 12) => { try { if (soundOn()) navigator.vibrate?.(ms); } catch { /* ignore */ } };
