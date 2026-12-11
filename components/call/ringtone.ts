/**
 * কলের রিংটোন — কোনো অডিও ফাইল লাগে না, ব্রাউজারেই ঘণ্টার মতো মিষ্টি সুর তৈরি হয়।
 *  - ইনকামিং: ৪ নোটের হালকা "চাইম" সুর + ইকো (ফোনের রিংটোনের মতো)
 *  - আউটগোয়িং (ডায়াল): নরম "টু-টু" রিংব্যাক
 *  - কানেক্ট / কল-শেষ: ছোট ইঙ্গিত-শব্দ
 * ব্রাউজার অটোপ্লে আটকালে প্রথম ট্যাপ/ক্লিকেই সাউন্ড চালু হয় (unlockAudio)।
 */
let ctx: AudioContext | null = null;
let hooked = false;

const AC = (): typeof AudioContext | null =>
  typeof window === "undefined" ? null : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null;

function ac(): AudioContext | null {
  if (!ctx) {
    const C = AC(); if (!C) return null;
    try { ctx = new C(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** প্রথম ইউজার-ট্যাপে অডিও খুলে রাখে, যাতে পরে ইনকামিং কলে রিংটোন বাজতে পারে */
export function unlockAudio() {
  if (typeof window === "undefined" || hooked) return;
  hooked = true;
  const go = () => {
    ac();
    if (ctx && ctx.state === "running") ["pointerdown", "touchend", "keydown", "click"].forEach((e) => window.removeEventListener(e, go, true));
  };
  ["pointerdown", "touchend", "keydown", "click"].forEach((e) => window.addEventListener(e, go, true));
  ac();
}

/** ঘণ্টার মতো একটি নোট: মূল সুর + অসমান হারমোনিক, দ্রুত আঘাত, ধীরে মিলিয়ে যাওয়া */
function bell(c: AudioContext, out: AudioNode, freq: number, at: number, dur = 1.1, vol = 0.2) {
  const t0 = c.currentTime + at;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(out);
  ([[1, 1], [2.01, 0.35], [2.76, 0.18], [4.2, 0.07]] as const).forEach(([m, a]) => {
    const o = c.createOscillator(), og = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(freq * m, t0); og.gain.value = a;
    o.connect(og); og.connect(g); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}

function pad(c: AudioContext, out: AudioNode, freq: number, at: number, dur: number, vol: number) {
  const t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = "triangle"; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
}

/** মাস্টার আউটপুট: হালকা ইকো (delay + feedback) যোগ করে ঘরোয়া রিভার্বের মতো লাগে */
function master(c: AudioContext, echo = true) {
  const m = c.createGain(); m.gain.value = 1; m.connect(c.destination);
  if (echo) {
    const d = c.createDelay(0.6); d.delayTime.value = 0.2;
    const fb = c.createGain(); fb.gain.value = 0.32;
    const wet = c.createGain(); wet.gain.value = 0.45;
    d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(c.destination);
    const inp = c.createGain(); inp.connect(m); inp.connect(d);
    return { input: inp as AudioNode, stop: () => { m.gain.cancelScheduledValues(0); m.gain.setTargetAtTime(0, c.currentTime, 0.04); wet.gain.setTargetAtTime(0, c.currentTime, 0.04); setTimeout(() => { try { m.disconnect(); wet.disconnect(); } catch { /* ignore */ } }, 400); } };
  }
  return { input: m as AudioNode, stop: () => { m.gain.setTargetAtTime(0, c.currentTime, 0.04); setTimeout(() => { try { m.disconnect(); } catch { /* ignore */ } }, 400); } };
}

// সুর (Hz): C6 E6 G6 E6 | G6 C7 ...
const N = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1568 };

/** "in" = ইনকামিং কল, "out" = ডায়াল হচ্ছে। যা ফেরত দেয় সেটা ডাকলে রিংটোন থামে */
export function startRing(mode: "in" | "out"): () => void {
  const c = ac();
  if (!c) return () => {};
  const m = master(c, mode === "in");
  let stopped = false;

  const phrase = () => {
    if (stopped) return;
    if (c.state === "suspended") c.resume().catch(() => {});
    try {
      if (mode === "in") {
        // দ্রুত ৪ নোটের আরোহী চাইম, তারপর সামান্য বিরতিতে নামমুখী ২ নোট
        const seq: [number, number][] = [[N.E6, 0], [N.G6, 0.16], [N.C6, 0.32], [N.E6, 0.48], [N.G6, 0.9], [N.E6, 1.06], [N.D6, 1.22], [N.C6, 1.38]];
        seq.forEach(([f, t], i) => bell(c, m.input, f, t, 1.0, i === 3 ? 0.22 : 0.18));
        pad(c, m.input, N.C5, 0, 1.6, 0.05); pad(c, m.input, N.G5, 0.02, 1.6, 0.035);
      } else {
        // নরম রিংব্যাক: দুইবার "টু-টু"
        [0, 0.55].forEach((t) => { pad(c, m.input, 440, t, 0.42, 0.09); pad(c, m.input, 554.37, t, 0.42, 0.06); });
      }
    } catch { /* ignore */ }
    if (mode === "in") { try { navigator.vibrate?.([350, 150, 350, 150, 350]); } catch { /* ignore */ } }
  };

  phrase();
  const iv = setInterval(phrase, mode === "in" ? 2900 : 3600);
  return () => { stopped = true; clearInterval(iv); try { navigator.vibrate?.(0); } catch { /* ignore */ } m.stop(); };
}

/** ছোট ইঙ্গিত-শব্দ */
export function playCue(kind: "connect" | "end" | "busy") {
  const c = ac(); if (!c) return;
  const m = master(c, false);
  try {
    if (kind === "connect") { bell(c, m.input, N.G5, 0, 0.5, 0.16); bell(c, m.input, N.C6, 0.12, 0.6, 0.16); }
    else if (kind === "end") { pad(c, m.input, 520, 0, 0.14, 0.12); pad(c, m.input, 390, 0.16, 0.2, 0.12); }
    else { [0, 0.3, 0.6].forEach((t) => pad(c, m.input, 480, t, 0.18, 0.1)); }
  } catch { /* ignore */ }
  setTimeout(() => m.stop(), 1200);
}
