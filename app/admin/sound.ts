/** অ্যাডমিন সাউন্ড — কোনো অডিও ফাইল লাগে না, ব্রাউজারের Web Audio দিয়ে তৈরি। চালু/বন্ধ ব্রাউজারে মনে থাকে। */
const KEY = "adm-sound";
let ctx: AudioContext | null = null;

export const soundOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const setSoundOn = (v: boolean) => { try { localStorage.setItem(KEY, v ? "on" : "off"); } catch { /* ignore */ } };

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  ctx ??= new C();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
/** ব্রাউজার প্রথম ট্যাপ/কী-প্রেসের আগে সাউন্ড চালাতে দেয় না — তাই প্রথম ইন্টার‍্যাকশনে "আনলক" করা হয় */
export const unlockAudio = () => { ac(); };

function note(freq: number, at: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
const bell = (f: number, at: number, dur: number, vol: number) => { note(f, at, dur, vol); note(f * 2.01, at, dur * 0.6, vol * 0.35); note(f * 3, at, dur * 0.35, vol * 0.12); };

/** 🛒 নতুন অর্ডার — তিন নোটের ঝংকার (হালকা বেল) */
export function playOrder() {
  if (!soundOn()) return;
  bell(659.25, 0, 0.9, 0.16); bell(830.61, 0.13, 0.9, 0.16); bell(987.77, 0.26, 0.9, 0.16); bell(1318.5, 0.42, 1.3, 0.14);
}
/** ✅ কাজ সফল (স্ট্যাটাস বদল ইত্যাদি) */
export function playSuccess() { if (!soundOn()) return; bell(783.99, 0, 0.5, 0.12); bell(1174.7, 0.11, 0.7, 0.12); }
/** মেনু/বাটনে হালকা টিক */
export function playTick() { if (!soundOn()) return; note(1500, 0, 0.05, 0.05, "triangle"); }
/** থিম বদলের নরম শব্দ */
export function playSwap() { if (!soundOn()) return; note(520, 0, 0.12, 0.07, "sine"); note(780, 0.07, 0.16, 0.07, "sine"); }
