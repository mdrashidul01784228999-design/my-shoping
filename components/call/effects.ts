/**
 * ভিডিও কলের স্ন্যাপচ্যাট-স্টাইল ইফেক্ট ইঞ্জিন।
 * ক্যামেরার ছবি → লুকানো <video> → <canvas> (ফিল্টার + ইফেক্ট + স্টিকার আঁকা) → canvas.captureStream() ট্র্যাক।
 * এই ট্র্যাকটাই WebRTC-তে পাঠানো হয়, তাই অপর পাশের মানুষও একই ইফেক্ট দেখে।
 */
export type FilterId = "none" | "beauty" | "warm" | "cool" | "vintage" | "bw" | "neon" | "dream" | "drama";
export type FxId = "none" | "hearts" | "sparkle" | "snow" | "confetti" | "bubbles";
export type StickerId = "none" | "crown" | "shades" | "hat" | "nose";

export const FILTERS: { id: FilterId; name: string; css: string; tint?: string; blend?: GlobalCompositeOperation; swatch: string }[] = [
  { id: "none", name: "নরমাল", css: "none", swatch: "linear-gradient(135deg,#cbd5e1,#64748b)" },
  { id: "beauty", name: "বিউটি", css: "brightness(1.08) contrast(.94) saturate(1.12) blur(.7px)", tint: "rgba(255,200,190,.10)", blend: "soft-light", swatch: "linear-gradient(135deg,#fde2e4,#f9a8b8)" },
  { id: "warm", name: "ওয়ার্ম", css: "saturate(1.2) contrast(1.05) sepia(.18)", tint: "rgba(255,140,40,.20)", blend: "soft-light", swatch: "linear-gradient(135deg,#fde68a,#fb923c)" },
  { id: "cool", name: "কুল", css: "saturate(1.1) contrast(1.05) hue-rotate(-8deg)", tint: "rgba(60,130,255,.22)", blend: "soft-light", swatch: "linear-gradient(135deg,#bae6fd,#3b82f6)" },
  { id: "vintage", name: "ভিন্টেজ", css: "sepia(.55) contrast(1.1) saturate(.9) brightness(1.02)", tint: "rgba(120,80,30,.20)", blend: "multiply", swatch: "linear-gradient(135deg,#d6b98c,#8b5e34)" },
  { id: "bw", name: "ব্ল্যাক-হোয়াইট", css: "grayscale(1) contrast(1.15)", tint: "rgba(0,0,0,.05)", blend: "multiply", swatch: "linear-gradient(135deg,#f5f5f5,#171717)" },
  { id: "neon", name: "নিয়ন", css: "saturate(2) contrast(1.25) hue-rotate(-18deg) brightness(1.02)", tint: "rgba(168,85,247,.25)", blend: "overlay", swatch: "linear-gradient(135deg,#22d3ee,#d946ef)" },
  { id: "dream", name: "ড্রিম", css: "brightness(1.12) saturate(1.25) blur(1.1px)", tint: "rgba(255,150,220,.20)", blend: "screen", swatch: "linear-gradient(135deg,#fbcfe8,#c4b5fd)" },
  { id: "drama", name: "ড্রামা", css: "contrast(1.35) saturate(.85) brightness(.92)", tint: "rgba(0,0,0,.18)", blend: "multiply", swatch: "linear-gradient(135deg,#475569,#0f172a)" },
];

export const FXS: { id: FxId; name: string; icon: string }[] = [
  { id: "none", name: "নেই", icon: "⭕" },
  { id: "hearts", name: "হার্ট", icon: "💖" },
  { id: "sparkle", name: "ঝিলিমিলি", icon: "✨" },
  { id: "snow", name: "তুষার", icon: "❄️" },
  { id: "confetti", name: "কনফেটি", icon: "🎉" },
  { id: "bubbles", name: "বুদবুদ", icon: "🫧" },
];

export const STICKERS: { id: StickerId; name: string; icon: string }[] = [
  { id: "none", name: "নেই", icon: "⭕" },
  { id: "crown", name: "মুকুট", icon: "👑" },
  { id: "shades", name: "সানগ্লাস", icon: "🕶️" },
  { id: "hat", name: "হ্যাট", icon: "🎩" },
  { id: "nose", name: "ক্লাউন", icon: "🔴" },
];

export const REACTIONS = ["❤️", "😂", "😮", "👏", "🔥", "🎉", "👍", "😍"];

type Particle = { x: number; y: number; vx: number; vy: number; s: number; r: number; vr: number; life: number; max: number; ch: string; color?: string; sway: number; ph: number };
type Face = { x: number; y: number; w: number; h: number };

export const fxSupported = (): boolean => {
  if (typeof document === "undefined") return false;
  try { const c = document.createElement("canvas"); return typeof (c as HTMLCanvasElement & { captureStream?: unknown }).captureStream === "function"; } catch { return false; }
};
export const faceSupported = (): boolean => typeof window !== "undefined" && "FaceDetector" in window;

export class FxEngine {
  readonly canvas = document.createElement("canvas");
  readonly track: MediaStreamTrack;
  private ctx: CanvasRenderingContext2D;
  private video = document.createElement("video");
  private filterId: FilterId = "none";
  private fxId: FxId = "none";
  private stickerId: StickerId = "none";
  private parts: Particle[] = [];
  private running = false;
  private raf = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private last = 0;
  private canFilter: boolean;
  private detector: { detect: (v: HTMLVideoElement) => Promise<{ boundingBox: DOMRectReadOnly }[]> } | null = null;
  private face: Face | null = null;
  private faceAt = 0;
  private faceBusy = false;
  private drawn = false; // ক্যামেরার অন্তত একটি ফ্রেম ক্যানভাসে আঁকা হয়েছে কি

  constructor(cam: MediaStreamTrack) {
    this.canvas.width = 640; this.canvas.height = 480;
    const c = this.canvas.getContext("2d", { alpha: false });
    if (!c) throw new Error("canvas");
    this.ctx = c;
    this.canFilter = typeof (c as unknown as { filter?: unknown }).filter === "string";
    this.video.muted = true; this.video.playsInline = true; this.video.autoplay = true;
    // DOM-এর বাইরের <video> অনেক মোবাইল ব্রাউজারে (বিশেষ করে iOS) চলে না → ক্যানভাস কালো থাকে, অপর পক্ষ কিছু দেখে না।
    // তাই অদৃশ্য অবস্থায় পেজে বসিয়ে রাখা হয়।
    this.video.setAttribute("playsinline", "true"); this.video.setAttribute("muted", "true");
    Object.assign(this.video.style, { position: "fixed", left: "-9999px", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none" });
    try { document.body.appendChild(this.video); } catch { /* ignore */ }
    this.setSource(cam);
    const stream = (this.canvas as HTMLCanvasElement & { captureStream: (fps?: number) => MediaStream }).captureStream(30);
    this.track = stream.getVideoTracks()[0];
    if (faceSupported()) {
      try { this.detector = new (window as unknown as { FaceDetector: new (o: object) => NonNullable<FxEngine["detector"]> }).FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); } catch { this.detector = null; }
    }
  }

  /** ক্যামেরা বদলালে (সামনে/পেছনে) শুধু উৎস বদলায়, পাঠানো ট্র্যাক একই থাকে */
  setSource(cam: MediaStreamTrack) {
    this.video.srcObject = new MediaStream([cam]);
    const play = () => this.video.play().catch(() => {});
    play(); this.video.onloadedmetadata = play;
  }
  /** প্রথম ফ্রেম আঁকা হলে true; ms-এর মধ্যে না হলে false (তখন কল ইফেক্ট ছাড়া সরাসরি ক্যামেরায় চলে) */
  waitFrame(ms: number): Promise<boolean> {
    return new Promise((res) => {
      const t0 = performance.now();
      const tick = () => { if (this.drawn) res(true); else if (performance.now() - t0 > ms) res(false); else setTimeout(tick, 60); };
      tick();
    });
  }
  setFilter(id: FilterId) { this.filterId = id; }
  setFx(id: FxId) { this.fxId = id; if (id === "none") this.parts = this.parts.filter((p) => p.life < 0); }
  setSticker(id: StickerId) { this.stickerId = id; this.face = null; }
  get filter() { return this.filterId; }
  get fx() { return this.fxId; }
  get sticker() { return this.stickerId; }

  /** স্ক্রিনে ভেসে ওঠা ইমোজি-রিঅ্যাকশন (দুই পক্ষই দেখে) */
  react(emoji: string) {
    const { width: w, height: h } = this.canvas;
    for (let i = 0; i < 7; i++) {
      this.parts.push({ x: w * (0.2 + Math.random() * 0.6), y: h * 1.02, vx: (Math.random() - 0.5) * 0.6, vy: -(2.2 + Math.random() * 2.2) * (h / 480), s: (34 + Math.random() * 30) * (h / 480), r: 0, vr: 0, life: 0, max: 110 + Math.random() * 40, ch: emoji, sway: 18 + Math.random() * 20, ph: Math.random() * 6 });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.loop();
  }
  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) clearTimeout(this.timer);
    try { this.track.stop(); } catch { /* ignore */ }
    this.video.srcObject = null;
    try { this.video.remove(); } catch { /* ignore */ }
  }

  private loop = () => {
    if (!this.running) return;
    const now = performance.now();
    if (now - this.last >= 30) { this.last = now; try { this.draw(); } catch { /* ignore */ } }
    // ট্যাব লুকানো থাকলে rAF থেমে যায় — তখন টাইমার দিয়ে চালু রাখি
    if (document.hidden) this.timer = setTimeout(this.loop, 40);
    else this.raf = requestAnimationFrame(this.loop);
  };

  private draw() {
    const v = this.video, cv = this.canvas, g = this.ctx;
    if (v.readyState < 2 || !v.videoWidth) return;
    if (cv.width !== v.videoWidth || cv.height !== v.videoHeight) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
    const w = cv.width, h = cv.height;
    const f = FILTERS.find((x) => x.id === this.filterId) ?? FILTERS[0];

    if (this.canFilter) (g as unknown as { filter: string }).filter = f.css;
    g.drawImage(v, 0, 0, w, h);
    this.drawn = true;
    if (this.canFilter) (g as unknown as { filter: string }).filter = "none";
    if (f.tint && f.blend) { g.globalCompositeOperation = f.blend; g.fillStyle = f.tint; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    if (this.filterId === "drama" || this.filterId === "vintage") {
      const grd = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(1, "rgba(0,0,0,.45)");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    }

    this.drawSticker(w);
    this.spawn(w, h);
    this.drawParticles(g, w, h);
  }

  // ---------- ফেস-স্টিকার (ব্রাউজারে FaceDetector থাকলে) ----------
  private drawSticker(_w: number) {
    if (this.stickerId === "none" || !this.detector) return;
    const now = performance.now();
    if (!this.faceBusy && now - this.faceAt > 110) {
      this.faceBusy = true; this.faceAt = now;
      this.detector.detect(this.video).then((r) => {
        const b = r[0]?.boundingBox;
        if (!b) { this.face = null; return; }
        const nf = { x: b.x + b.width / 2, y: b.y, w: b.width, h: b.height };
        this.face = this.face ? { x: this.face.x + (nf.x - this.face.x) * 0.5, y: this.face.y + (nf.y - this.face.y) * 0.5, w: this.face.w + (nf.w - this.face.w) * 0.4, h: this.face.h + (nf.h - this.face.h) * 0.4 } : nf;
      }).catch(() => { this.face = null; }).finally(() => { this.faceBusy = false; });
    }
    const f = this.face; if (!f) return;
    const g = this.ctx; g.save(); g.textAlign = "center"; g.textBaseline = "middle";
    const put = (ch: string, x: number, y: number, size: number) => { g.font = `${Math.round(size)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(ch, x, y); };
    if (this.stickerId === "crown") put("👑", f.x, f.y - f.h * 0.05, f.w * 0.95);
    else if (this.stickerId === "hat") put("🎩", f.x, f.y - f.h * 0.12, f.w * 1.05);
    else if (this.stickerId === "shades") put("🕶️", f.x, f.y + f.h * 0.38, f.w * 1.0);
    else if (this.stickerId === "nose") put("🔴", f.x, f.y + f.h * 0.62, f.w * 0.26);
    g.restore();
    void _w;
  }

  // ---------- কণা-ইফেক্ট ----------
  private spawn(w: number, h: number) {
    if (this.fxId === "none") return;
    const k = h / 480;
    const R = Math.random;
    const add = (p: Partial<Particle>) => this.parts.push({ x: 0, y: 0, vx: 0, vy: 0, s: 20, r: 0, vr: 0, life: 0, max: 160, ch: "", sway: 0, ph: R() * 6, ...p });
    if (this.fxId === "hearts" && R() < 0.35) add({ x: R() * w, y: h + 20, vy: -(1.2 + R() * 1.8) * k, s: (18 + R() * 26) * k, ch: ["💖", "💗", "💕", "❤️", "💓"][(R() * 5) | 0], max: 200, sway: 14 + R() * 18 });
    else if (this.fxId === "sparkle" && R() < 0.55) add({ x: R() * w, y: R() * h, s: (12 + R() * 22) * k, ch: ["✨", "⭐", "🌟"][(R() * 3) | 0], max: 40 + R() * 30, vr: (R() - 0.5) * 0.1 });
    else if (this.fxId === "snow" && R() < 0.5) add({ x: R() * w, y: -20, vy: (1 + R() * 1.6) * k, vx: (R() - 0.5) * 0.6, s: (10 + R() * 18) * k, ch: "❄️", max: 320, sway: 10 + R() * 14 });
    else if (this.fxId === "confetti" && R() < 0.7) add({ x: R() * w, y: -10, vy: (2 + R() * 3) * k, vx: (R() - 0.5) * 2, s: (6 + R() * 8) * k, ch: "", color: ["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"][(R() * 6) | 0], max: 220, vr: (R() - 0.5) * 0.3 });
    else if (this.fxId === "bubbles" && R() < 0.3) add({ x: R() * w, y: h + 20, vy: -(1 + R() * 1.6) * k, s: (14 + R() * 34) * k, ch: "", max: 260, sway: 8 + R() * 14 });
    if (this.parts.length > 220) this.parts.splice(0, this.parts.length - 220);
  }

  private drawParticles(g: CanvasRenderingContext2D, w: number, h: number) {
    g.save(); g.textAlign = "center"; g.textBaseline = "middle";
    const out: Particle[] = [];
    for (const p of this.parts) {
      p.life++; p.ph += 0.05;
      p.x += p.vx + (p.sway ? Math.sin(p.ph) * p.sway * 0.03 : 0); p.y += p.vy; p.r += p.vr;
      if (p.life > p.max || p.y < -60 || p.y > h + 60 || p.x < -60 || p.x > w + 60) continue;
      const fade = Math.min(1, (p.max - p.life) / 25, p.life / 8);
      g.globalAlpha = Math.max(0, fade);
      if (p.ch) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.font = `${Math.round(p.s)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(p.ch, 0, 0); g.restore(); }
      else if (p.color) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.color; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      else { // বুদবুদ
        g.beginPath(); g.arc(p.x, p.y, p.s / 2, 0, Math.PI * 2);
        g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; g.stroke();
        g.fillStyle = "rgba(255,255,255,.12)"; g.fill();
        g.beginPath(); g.arc(p.x - p.s * 0.17, p.y - p.s * 0.17, p.s * 0.1, 0, Math.PI * 2); g.fillStyle = "rgba(255,255,255,.8)"; g.fill();
      }
      out.push(p);
    }
    g.restore(); g.globalAlpha = 1;
    this.parts = out;
  }
}
