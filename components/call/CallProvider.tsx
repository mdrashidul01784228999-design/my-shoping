"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { ApiError, api, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import { IcAnswer, IcAnswerVideo, IcClose, IcFlip, IcHangup, IcMic, IcMicOff, IcSparkle, IcVideo, IcVideoOff } from "./CallIcons";
import { FILTERS, FXS, FxEngine, REACTIONS, STICKERS, faceSupported, fxSupported, type FilterId, type FxId, type StickerId } from "./effects";
import { playCue, startRing, unlockAudio } from "./ringtone";
import "./call.css";

/**
 * মেসেঞ্জারের অডিও/ভিডিও কল (WebRTC)। আওয়াজ-ছবি সরাসরি দুই ব্রাউজারের মধ্যে যায়; সার্ভার (Laravel) শুধু
 * কল-অফার/উত্তর/ICE পৌঁছে দেয় (/api/my/call/*, পোলিং)। লগইন থাকলে সাইটের যেকোনো পেজে ইনকামিং কল রিং করে।
 * ভিডিও কলে স্ন্যাপচ্যাট-স্টাইল ফিল্টার/ইফেক্ট/স্টিকার/রিঅ্যাকশন: ছবি ক্যানভাসে প্রসেস হয়ে যায় (effects.ts), তাই অপর পাশেও দেখা যায়।
 */
type Kind = "audio" | "video";
type Peer = { id: string; name: string; avatar?: string | null; verified?: boolean };
type CallInfo = { id: number; kind: Kind; status: string; mine: boolean; reason?: string | null; peer: Peer | null; offer?: string | null; answer?: string | null };
type StateRes = { call: CallInfo; ice: string[]; ice_total: number };
type Phase = "idle" | "calling" | "incoming" | "connecting" | "active" | "ended";
type Ctx = { phase: Phase; startCall: (peerId: string, kind: Kind, info?: { name?: string; avatar?: string | null }) => Promise<void> };
type Tab = "filter" | "fx" | "sticker" | "react";

const CallCtx = createContext<Ctx>({ phase: "idle", startCall: async () => {} });
export const useCall = () => useContext(CallCtx);

const mmss = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const supported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== "undefined";

/**
 * আওয়াজ আরও পরিষ্কার: Opus কোডেকে ৬৪kbps মনো স্পিচ, ইন-ব্যান্ড FEC (প্যাকেট হারালে মেরামত), ২০ms ফ্রেম।
 * ভিডিও: SDP-তে শুধু বিটরেট-হিন্ট; আসল সীমা connected হওয়ার পর sender-এ বসে (tuneVideo)।
 */
function tuneSdp(sdp: string): string {
  try {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/);
    if (!m) return sdp;
    const pt = m[1];
    const want = "minptime=10;useinbandfec=1;usedtx=0;stereo=0;sprop-stereo=0;maxaveragebitrate=64000;maxplaybackrate=48000";
    const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
    if (re.test(sdp)) return sdp.replace(re, (_a, cur: string) => {
      const keep = cur.split(";").filter((x) => x && !/^(minptime|useinbandfec|usedtx|stereo|sprop-stereo|maxaveragebitrate|maxplaybackrate)=/.test(x));
      return `a=fmtp:${pt} ${[...keep, want].join(";")}`;
    });
    return sdp.replace(m[0], `${m[0]}\r\na=fmtp:${pt} ${want}`);
  } catch { return sdp; }
}

/** কানেক্ট হলে ভিডিও sender-এর বিটরেট/ফ্রেমরেট বাড়িয়ে ছবি পরিষ্কার রাখে (ব্রাউজার নেটওয়ার্ক অনুযায়ী নিজে কমিয়ে নেয়) */
async function tuneVideo(pc: RTCPeerConnection) {
  for (const sender of pc.getSenders()) {
    const t = sender.track; if (!t) continue;
    try {
      if (t.kind === "video") { (t as MediaStreamTrack & { contentHint?: string }).contentHint = "motion"; }
      if (t.kind === "audio") { (t as MediaStreamTrack & { contentHint?: string }).contentHint = "speech"; }
      const p = sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      if (t.kind === "video") { p.encodings[0].maxBitrate = 2_200_000; p.encodings[0].maxFramerate = 30; (p as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = "balanced"; }
      else { p.encodings[0].maxBitrate = 64_000; (p.encodings[0] as RTCRtpEncodingParameters & { priority?: string }).priority = "high"; }
      await sender.setParameters(p);
    } catch { /* কিছু ব্রাউজারে সাপোর্ট নেই — সমস্যা নেই */ }
  }
}

const endText = (c: CallInfo): string => {
  if (c.status === "declined") return c.mine ? "কল প্রত্যাখ্যান করা হয়েছে" : "কল কেটে দেওয়া হয়েছে";
  if (c.status === "missed") return c.mine ? "কেউ ধরেনি" : "মিসড কল";
  if (c.status === "cancelled") return c.mine ? "কল বাতিল" : "মিসড কল";
  if (c.reason === "lost") return "সংযোগ হারিয়ে গেছে";
  return "কল শেষ";
};

export default function CallProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const path = usePathname() || "/";
  const [phase, setPhaseState] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const curPhase = (): Phase => phaseRef.current; // await-এর পরে বর্তমান অবস্থা পড়তে (TS ন্যারোয়িং এড়াতে)
  const [info, setInfo] = useState<{ kind: Kind; peer: Peer | null } | null>(null);
  const [msg, setMsg] = useState("");
  const [secs, setSecs] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const [quality, setQuality] = useState(3);
  const [tab, setTab] = useState<Tab>("filter");
  const [sel, setSel] = useState<{ filter: FilterId; fx: FxId; sticker: StickerId }>({ filter: "none", fx: "none", sticker: "none" });
  const remoteRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const incRef = useRef<CallInfo | null>(null);
  const S = useRef({
    pc: null as RTCPeerConnection | null, local: null as MediaStream | null, raw: null as MediaStream | null, remote: null as MediaStream | null, fx: null as FxEngine | null,
    id: 0, kind: "audio" as Kind, facing: "user" as "user" | "environment", iceIdx: 0, outbox: [] as string[], pending: [] as RTCIceCandidateInit[],
    poll: null as ReturnType<typeof setInterval> | null, flush: null as ReturnType<typeof setInterval> | null, timer: null as ReturnType<typeof setInterval> | null,
    disc: null as ReturnType<typeof setTimeout> | null, ringStop: null as (() => void) | null, startedAt: 0, ice: null as RTCIceServer[] | null, relay: false, lastStats: { lost: 0, recv: 0 }, qTimer: null as ReturnType<typeof setInterval> | null,
    wake: null as { release: () => Promise<void> } | null,
  });

  useEffect(() => { unlockAudio(); }, []);

  const attach = () => {
    const s = S.current;
    if (s.remote) {
      if (audioRef.current && audioRef.current.srcObject !== s.remote) audioRef.current.srcObject = s.remote;
      if (audioRef.current?.paused) audioRef.current.play().catch(() => {});
      if (remoteRef.current && remoteRef.current.srcObject !== s.remote) remoteRef.current.srcObject = s.remote;
      if (remoteRef.current?.paused) remoteRef.current.play().catch(() => {});
    }
    if (localRef.current && s.local && localRef.current.srcObject !== s.local) localRef.current.srcObject = s.local;
    const v = s.remote?.getVideoTracks().find((t) => t.readyState === "live" && !t.muted);
    setRemoteVideo(!!v);
  };
  useEffect(() => { attach(); });

  const cleanup = () => {
    const s = S.current;
    [s.poll, s.flush, s.timer, s.qTimer].forEach((t) => t && clearInterval(t));
    s.qTimer = null;
    if (s.disc) clearTimeout(s.disc);
    s.poll = s.flush = s.timer = null; s.disc = null;
    s.ringStop?.(); s.ringStop = null;
    try { s.fx?.stop(); } catch { /* ignore */ }
    s.raw?.getTracks().forEach((t) => t.stop());
    s.local?.getTracks().forEach((t) => t.stop());
    try { s.pc?.close(); } catch { /* ignore */ }
    try { s.wake?.release().catch(() => {}); } catch { /* ignore */ }
    s.wake = null; s.fx = null; s.raw = null;
    s.pc = null; s.local = null; s.remote = null; s.id = 0; s.outbox = []; s.pending = []; s.iceIdx = 0; s.startedAt = 0;
    setMuted(false); setCamOff(false); setSecs(0); setRemoteVideo(false); setFxOpen(false); setQuality(3); setSel({ filter: "none", fx: "none", sticker: "none" });
  };
  const reset = () => { cleanup(); incRef.current = null; setPhase("idle"); setInfo(null); setMsg(""); };
  const finish = (text: string, cue = true) => {
    if (phaseRef.current === "idle" || phaseRef.current === "ended") return;
    cleanup(); setMsg(text); setPhase("ended");
    if (cue) playCue("end");
    setTimeout(() => { if (phaseRef.current === "ended") reset(); }, 2200);
  };
  const hang = (text: string) => {
    const id = S.current.id;
    if (id) post(`/my/call/${id}/end`, undefined, { silent: true }).catch(() => {});
    finish(text);
  };

  const addIce = (list: string[]) => {
    const s = S.current;
    for (const raw of list) {
      let c: RTCIceCandidateInit; try { c = JSON.parse(raw); } catch { continue; }
      if (s.pc?.remoteDescription) s.pc.addIceCandidate(c).catch(() => {}); else s.pending.push(c);
    }
  };
  const setRemote = async (desc: string) => {
    const s = S.current; if (!s.pc) return;
    await s.pc.setRemoteDescription(JSON.parse(desc));
    for (const c of s.pending) s.pc.addIceCandidate(c).catch(() => {});
    s.pending = [];
  };

  /** নেটওয়ার্ক মান: RTT + প্যাকেট-লস থেকে ০–৩ বার; খারাপ হলে ব্যবহারকারীকে জানায় */
  const startQuality = (pc: RTCPeerConnection) => {
    const s = S.current; if (s.qTimer) clearInterval(s.qTimer);
    s.lastStats = { lost: 0, recv: 0 };
    s.qTimer = setInterval(async () => {
      try {
        const st = await pc.getStats();
        let rtt = 0, lost = 0, recv = 0;
        st.forEach((r) => {
          if (r.type === "candidate-pair" && (r as RTCIceCandidatePairStats).state === "succeeded" && (r as RTCIceCandidatePairStats).nominated) rtt = ((r as RTCIceCandidatePairStats).currentRoundTripTime ?? 0) * 1000;
          if (r.type === "inbound-rtp") { lost += (r as RTCInboundRtpStreamStats).packetsLost ?? 0; recv += (r as RTCInboundRtpStreamStats).packetsReceived ?? 0; }
        });
        const dl = Math.max(0, lost - s.lastStats.lost), dr = Math.max(0, recv - s.lastStats.recv);
        s.lastStats = { lost, recv };
        const loss = dl + dr > 0 ? dl / (dl + dr) : 0;
        setQuality(loss > 0.12 || rtt > 600 ? 1 : loss > 0.04 || rtt > 300 ? 2 : 3);
      } catch { /* ignore */ }
    }, 3000);
  };

  const makePc = async (): Promise<RTCPeerConnection> => {
    const s = S.current;
    if (!s.ice) {
      try { const c = await api<{ ice_servers: RTCIceServer[]; relay_only?: boolean }>("/my/call/config", { silent: true }); s.ice = c.ice_servers; s.relay = !!c.relay_only; }
      catch { s.ice = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }]; s.relay = false; }
    }
    const pc = new RTCPeerConnection({ iceServers: s.ice, iceCandidatePoolSize: 4, bundlePolicy: "max-bundle", ...(s.relay ? { iceTransportPolicy: "relay" as RTCIceTransportPolicy } : {}) });
    s.pc = pc; s.remote = new MediaStream();
    pc.onicecandidate = (e) => { if (e.candidate) s.outbox.push(JSON.stringify(e.candidate.toJSON())); };
    pc.ontrack = (e) => {
      const rs = s.remote; if (!rs) return;
      const src = e.streams[0] ? e.streams[0].getTracks() : [e.track];
      src.forEach((t) => {
        if (!rs.getTracks().includes(t)) rs.addTrack(t);
        // অপর পক্ষ ক্যামেরা বন্ধ/চালু করলে ছবি দেখানো বা অবতার দেখানো বদলায়
        t.onmute = t.onunmute = t.onended = () => attach();
      });
      attach();
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected") {
        if (s.disc) { clearTimeout(s.disc); s.disc = null; }
        if (phaseRef.current !== "active") {
          setPhase("active"); s.ringStop?.(); s.ringStop = null; s.startedAt = Date.now();
          playCue("connect"); void tuneVideo(pc); startQuality(pc);
          s.timer = setInterval(() => setSecs(Math.floor((Date.now() - s.startedAt) / 1000)), 1000);
          try { (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((w) => { s.wake = w; }).catch(() => {}); } catch { /* ignore */ }
        }
      } else if (st === "disconnected") {
        if (!s.disc) s.disc = setTimeout(() => hang("সংযোগ কেটে গেছে"), 12000);
      } else if (st === "failed") {
        hang("সংযোগ করা যায়নি — নেটওয়ার্ক বদলে আবার চেষ্টা করুন");
      }
    };
    return pc;
  };

  /** ক্যামেরা/মাইক চালু করে। ভিডিও কলে ক্যামেরার ছবি ইফেক্ট-ইঞ্জিনের ভেতর দিয়ে পাঠানো হয় */
  const getMedia = async (kind: Kind): Promise<MediaStream | null> => {
    if (!supported()) { toast.error(window.isSecureContext ? "এই ব্রাউজারে কল সাপোর্ট নেই" : "কল করতে নিরাপদ সংযোগ (HTTPS) লাগে"); return null; }
    const ask = (video: MediaTrackConstraints | false) => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, sampleRate: 48000, sampleSize: 16 }, video });
    let raw: MediaStream;
    try {
      raw = await ask(kind === "video" ? { facingMode: S.current.facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } : false);
    } catch (e) {
      const n = (e as DOMException)?.name;
      if (kind === "video" && (n === "OverconstrainedError" || n === "NotReadableError" || n === "AbortError")) {
        try { raw = await ask({ facingMode: S.current.facing }); } catch { toast.error("ক্যামেরা চালু করা যায়নি — অন্য অ্যাপ ক্যামেরা ব্যবহার করছে কি?"); return null; }
      } else {
        toast.error(n === "NotAllowedError" ? "মাইক্রোফোন/ক্যামেরার অনুমতি দিন" : n === "NotFoundError" ? "মাইক্রোফোন/ক্যামেরা পাওয়া যায়নি" : "মাইক্রোফোন/ক্যামেরা চালু করা যায়নি");
        return null;
      }
    }
    const s = S.current; s.raw = raw; s.fx = null;
    const cam = raw.getVideoTracks()[0];
    if (kind === "video" && cam && fxSupported()) {
      try {
        const fx = new FxEngine(cam); fx.start();
        // ইফেক্ট-ইঞ্জিন ফ্রেম না দিলে (কালো ভিডিও) ইফেক্ট বাদ দিয়ে সরাসরি ক্যামেরার ছবিই পাঠানো হয়
        if (await fx.waitFrame(3000)) { s.fx = fx; return new MediaStream([...raw.getAudioTracks(), fx.track]); }
        fx.stop();
      } catch { /* নিচে সরাসরি ক্যামেরা */ }
      s.fx = null;
    }
    return raw;
  };

  const beginFlush = () => {
    const s = S.current; if (s.flush) clearInterval(s.flush);
    s.flush = setInterval(() => {
      if (!s.id || !s.outbox.length) return;
      const batch = s.outbox.splice(0, 20);
      post(`/my/call/${s.id}/ice`, { candidates: batch }, { silent: true }).catch(() => { s.outbox.unshift(...batch); });
    }, 350);
  };

  const beginPoll = () => {
    const s = S.current; if (s.poll) clearInterval(s.poll);
    let busy = false;
    s.poll = setInterval(async () => {
      if (busy || !s.id) return;
      busy = true; const id = s.id;
      try {
        const r = await api<StateRes>(`/my/call/${id}?ice=${s.iceIdx}`, { silent: true });
        if (id !== s.id) return;
        const c = r.call;
        if (c.mine && c.answer && s.pc && !s.pc.remoteDescription) {
          await setRemote(c.answer);
          if (phaseRef.current === "calling") { setPhase("connecting"); s.ringStop?.(); s.ringStop = null; }
        }
        if (r.ice.length) addIce(r.ice);
        s.iceIdx = r.ice_total;
        if (c.status !== "ringing" && c.status !== "active") finish(endText(c));
      } catch { /* পরের সেকেন্ডে আবার */ } finally { busy = false; }
    }, 900);
  };

  const startCall = useCallback<Ctx["startCall"]>(async (peerId, kind, pinfo) => {
    if (!user) { toast.error("কল করতে লগইন করুন"); return; }
    if (phaseRef.current !== "idle") return;
    unlockAudio();
    const s = S.current; s.kind = kind; s.facing = "user";
    setInfo({ kind, peer: { id: peerId, name: pinfo?.name || "ইউজার", avatar: pinfo?.avatar } }); setMsg(""); setPhase("calling");
    const stream = await getMedia(kind);
    if (!stream) { reset(); return; }
    if (curPhase() !== "calling") { s.raw?.getTracks().forEach((t) => t.stop()); s.fx?.stop(); return; } // অনুমতি চাওয়ার সময়েই কেটে দিলে
    s.local = stream;
    try {
      const pc = await makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      const raw = await pc.createOffer();
      const offer = { type: raw.type, sdp: tuneSdp(raw.sdp ?? "") };
      await pc.setLocalDescription(offer);
      const r = await post<{ call: CallInfo }>(`/my/call/start/${encodeURIComponent(peerId)}`, { kind, offer: JSON.stringify(offer) });
      s.id = r.call.id;
      if (curPhase() !== "calling") { post(`/my/call/${r.call.id}/end`, undefined, { silent: true }).catch(() => {}); return; } // POST চলার সময় ইউজার কেটে দিলে সার্ভারেও কেটে দাও
      if (r.call.peer) setInfo({ kind, peer: r.call.peer });
      s.ringStop = startRing("out"); beginPoll(); beginFlush();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) playCue("busy");
      if (!(e instanceof ApiError)) toast.error("কল শুরু করা যায়নি");
      reset();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const showIncoming = (c: CallInfo) => {
    const s = S.current;
    incRef.current = c; s.kind = c.kind; s.id = c.id;
    setInfo({ kind: c.kind, peer: c.peer }); setMsg(""); setPhase("incoming");
    s.ringStop = startRing("in");
    if (s.poll) clearInterval(s.poll);
    s.poll = setInterval(async () => {
      try {
        const r = await api<StateRes>(`/my/call/${c.id}`, { silent: true });
        if (phaseRef.current === "incoming" && r.call.status !== "ringing") finish(r.call.status === "active" ? "অন্য ডিভাইসে ধরা হয়েছে" : "মিসড কল");
      } catch { /* ignore */ }
    }, 1200);
  };

  const accept = async () => {
    const s = S.current, inc = incRef.current;
    if (!inc || phaseRef.current !== "incoming") return;
    unlockAudio();
    s.ringStop?.(); s.ringStop = null; s.facing = "user"; setPhase("connecting");
    const stream = await getMedia(inc.kind);
    if (!stream) { post(`/my/call/${inc.id}/end`, undefined, { silent: true }).catch(() => {}); reset(); return; }
    s.local = stream; s.id = inc.id;
    try {
      const pc = await makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await pc.setRemoteDescription(JSON.parse(inc.offer || "{}"));
      const rawAns = await pc.createAnswer();
      const ans = { type: rawAns.type, sdp: tuneSdp(rawAns.sdp ?? "") };
      await pc.setLocalDescription(ans);
      await post(`/my/call/${inc.id}/answer`, { answer: JSON.stringify(ans) }, { silent: true });
      beginPoll(); beginFlush();
    } catch { hang("কল ধরা যায়নি"); }
  };
  const decline = () => { const id = S.current.id; if (id) post(`/my/call/${id}/end`, undefined, { silent: true }).catch(() => {}); reset(); };

  // ইনকামিং কল খোঁজা (লগইন থাকলে, ট্যাব খোলা থাকলে ২.৫ সেকেন্ডে একবার)
  useEffect(() => {
    if (!user || path.startsWith("/admin")) return;
    let live = true;
    const check = async () => {
      if (!live || phaseRef.current !== "idle" || document.visibilityState !== "visible") return;
      try {
        const r = await api<{ call: CallInfo | null }>("/my/call/incoming", { silent: true });
        if (live && r.call && phaseRef.current === "idle") showIncoming(r.call);
      } catch { /* ignore */ }
    };
    check();
    const t = setInterval(check, 2500);
    document.addEventListener("visibilitychange", check);
    return () => { live = false; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, path]);

  useEffect(() => () => cleanup(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMute = () => { const t = S.current.local?.getAudioTracks()[0]; if (!t) return; t.enabled = !t.enabled; setMuted(!t.enabled); };
  const toggleCam = () => {
    const s = S.current;
    const t = s.local?.getVideoTracks()[0]; if (!t) return;
    const on = !t.enabled;
    t.enabled = on;
    s.raw?.getVideoTracks().forEach((x) => { x.enabled = on; });
    setCamOff(!on);
  };
  const flip = async () => {
    const s = S.current; if (s.kind !== "video" || !s.local) return;
    const next = s.facing === "user" ? "environment" : "user";
    try {
      const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } });
      const nt = ns.getVideoTracks()[0];
      if (s.fx) s.fx.setSource(nt);
      else {
        const sender = s.pc?.getSenders().find((x) => x.track?.kind === "video");
        await sender?.replaceTrack(nt);
        s.local.getVideoTracks().forEach((t) => { t.stop(); s.local?.removeTrack(t); });
        s.local.addTrack(nt);
      }
      s.raw?.getVideoTracks().forEach((t) => { t.stop(); s.raw?.removeTrack(t); });
      s.raw?.addTrack(nt);
      s.facing = next; setCamOff(false); attach();
    } catch { toast.error("ক্যামেরা বদলানো যায়নি"); }
  };

  const pickFilter = (id: FilterId) => { S.current.fx?.setFilter(id); setSel((x) => ({ ...x, filter: id })); };
  const pickFx = (id: FxId) => { S.current.fx?.setFx(id); setSel((x) => ({ ...x, fx: id })); };
  const pickSticker = (id: StickerId) => { S.current.fx?.setSticker(id); setSel((x) => ({ ...x, sticker: id })); };
  const react = (e: string) => { S.current.fx?.react(e); };

  const value = useMemo<Ctx>(() => ({ phase, startCall }), [phase, startCall]);
  const kind = info?.kind ?? "audio";
  const showRemote = kind === "video" && remoteVideo && (phase === "active" || phase === "connecting");
  const canFx = kind === "video" && !!S.current.fx && (phase === "calling" || phase === "connecting" || phase === "active");
  const status = phase === "calling" ? "রিং হচ্ছে…" : phase === "incoming" ? (kind === "video" ? "ভিডিও কল আসছে…" : "অডিও কল আসছে…") : phase === "connecting" ? "সংযোগ হচ্ছে…" : phase === "active" ? mmss(secs) : msg;
  const hasFace = faceSupported();

  return (
    <CallCtx.Provider value={value}>
      {children}
      {phase !== "idle" && info && (
        <div className={`cl-root ${showRemote ? "show-remote" : ""} ${phase === "incoming" ? "is-incoming" : ""} ${kind === "video" ? "is-video" : ""}`} role="dialog" aria-modal="true" aria-label={kind === "video" ? "ভিডিও কল" : "অডিও কল"}>
          <div className="cl-bg" aria-hidden />
          <audio ref={audioRef} autoPlay playsInline />
          <video ref={remoteRef} className="cl-remote" autoPlay playsInline muted />
          <div className="cl-center">
            <div className={`cl-av ${phase === "calling" || phase === "incoming" ? "ring" : ""} ${phase === "active" && !showRemote ? "live" : ""}`}><Avatar src={info.peer?.avatar} name={info.peer?.name} size={124} /></div>
            <div className="cl-who">
              <h2>{info.peer?.name ?? "ইউজার"}</h2>
              <p className="cl-status" aria-live="polite"><span className="cl-kind">{kind === "video" ? <IcVideo size={15} /> : <IcAnswer size={14} />}{kind === "video" ? "ভিডিও কল" : "অডিও কল"}</span>{status && <span className="cl-dot">·</span>}<span>{status}</span>{phase === "active" && <span className={`cl-sig q${quality}`} title={quality === 3 ? "নেটওয়ার্ক ভালো" : quality === 2 ? "নেটওয়ার্ক মোটামুটি" : "নেটওয়ার্ক দুর্বল"} aria-label="নেটওয়ার্ক মান"><i /><i /><i /></span>}</p>
              {phase === "active" && quality === 1 && <p className="cl-weak">⚠ নেটওয়ার্ক দুর্বল — আওয়াজ/ছবি কাটতে পারে</p>}
            </div>
          </div>
          {kind === "video" && phase !== "incoming" && phase !== "ended" && (
            <video ref={localRef} className={`cl-local ${camOff ? "off" : ""} ${S.current.facing === "user" ? "mirror" : ""}`} autoPlay playsInline muted />
          )}

          {fxOpen && canFx && (
            <div className="cl-fx" role="group" aria-label="ভিডিও ইফেক্ট">
              <div className="cl-fx-tabs">
                {([["filter", "ফিল্টার"], ["fx", "ইফেক্ট"], ...(hasFace ? [["sticker", "স্টিকার"]] : []), ["react", "রিঅ্যাকশন"]] as [Tab, string][]).map(([k, n]) => (
                  <button key={k} type="button" className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>
                ))}
                <button type="button" className="cl-fx-x" onClick={() => setFxOpen(false)} aria-label="বন্ধ করুন"><IcClose size={18} /></button>
              </div>
              <div className="cl-fx-row">
                {tab === "filter" && FILTERS.map((f) => (
                  <button key={f.id} type="button" className={`cl-chip ${sel.filter === f.id ? "on" : ""}`} onClick={() => pickFilter(f.id)}><i style={{ background: f.swatch }} /><small>{f.name}</small></button>
                ))}
                {tab === "fx" && FXS.map((f) => (
                  <button key={f.id} type="button" className={`cl-chip ${sel.fx === f.id ? "on" : ""}`} onClick={() => pickFx(f.id)}><i className="em">{f.icon}</i><small>{f.name}</small></button>
                ))}
                {tab === "sticker" && STICKERS.map((f) => (
                  <button key={f.id} type="button" className={`cl-chip ${sel.sticker === f.id ? "on" : ""}`} onClick={() => pickSticker(f.id)}><i className="em">{f.icon}</i><small>{f.name}</small></button>
                ))}
                {tab === "react" && REACTIONS.map((e) => (
                  <button key={e} type="button" className="cl-chip react" onClick={() => react(e)} aria-label={`রিঅ্যাকশন ${e}`}><i className="em">{e}</i></button>
                ))}
              </div>
            </div>
          )}

          <div className="cl-bar">
            {phase === "incoming" ? (
              <>
                <button type="button" className="cl-btn red" onClick={decline} aria-label="কল কেটে দিন"><span><IcHangup size={28} /></span><small>কাটুন</small></button>
                <button type="button" className="cl-btn green" onClick={accept} aria-label="কল ধরুন"><span>{kind === "video" ? <IcAnswerVideo size={28} /> : <IcAnswer size={28} />}</span><small>ধরুন</small></button>
              </>
            ) : phase !== "ended" ? (
              <>
                <button type="button" className={`cl-btn ${muted ? "on" : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "মাইক চালু করুন" : "মাইক বন্ধ করুন"}><span>{muted ? <IcMicOff size={26} /> : <IcMic size={26} />}</span><small>{muted ? "মিউট" : "মাইক"}</small></button>
                {kind === "video" && <button type="button" className={`cl-btn ${camOff ? "on" : ""}`} onClick={toggleCam} aria-pressed={camOff} aria-label={camOff ? "ক্যামেরা চালু করুন" : "ক্যামেরা বন্ধ করুন"}><span>{camOff ? <IcVideoOff size={26} /> : <IcVideo size={26} />}</span><small>ক্যামেরা</small></button>}
                {kind === "video" && <button type="button" className="cl-btn" onClick={flip} aria-label="ক্যামেরা ঘোরান"><span><IcFlip size={26} /></span><small>ঘোরান</small></button>}
                {canFx && <button type="button" className={`cl-btn fx ${fxOpen ? "on" : ""}`} onClick={() => setFxOpen((v) => !v)} aria-pressed={fxOpen} aria-label="ইফেক্ট"><span><IcSparkle size={26} /></span><small>ইফেক্ট</small></button>}
                <button type="button" className="cl-btn red" onClick={() => hang("কল শেষ")} aria-label="কল শেষ করুন"><span><IcHangup size={28} /></span><small>শেষ</small></button>
              </>
            ) : null}
          </div>
        </div>
      )}
    </CallCtx.Provider>
  );
}
