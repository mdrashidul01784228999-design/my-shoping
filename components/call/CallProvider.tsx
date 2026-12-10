"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/components/Providers";
import { ApiError, api, post } from "@/lib/client";
import { toast } from "@/lib/toast";
import "./call.css";

/**
 * মেসেঞ্জারের অডিও/ভিডিও কল (WebRTC)। আওয়াজ-ছবি সরাসরি দুই ব্রাউজারের মধ্যে যায়; সার্ভার (Laravel) শুধু
 * কল-অফার/উত্তর/ICE পৌঁছে দেয় (/api/my/call/*, ১ সেকেন্ডের পোলিং)। লগইন থাকলে সাইটের যেকোনো পেজে ইনকামিং কল রিং করে।
 */
type Kind = "audio" | "video";
type Peer = { id: string; name: string; avatar?: string | null; verified?: boolean };
type CallInfo = { id: number; kind: Kind; status: string; mine: boolean; reason?: string | null; peer: Peer | null; offer?: string | null; answer?: string | null };
type StateRes = { call: CallInfo; ice: string[]; ice_total: number };
type Phase = "idle" | "calling" | "incoming" | "connecting" | "active" | "ended";
type Ctx = { phase: Phase; startCall: (peerId: string, kind: Kind, info?: { name?: string; avatar?: string | null }) => Promise<void> };

const CallCtx = createContext<Ctx>({ phase: "idle", startCall: async () => {} });
export const useCall = () => useContext(CallCtx);

const mmss = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** রিংটোন (ফাইল ছাড়া, ব্রাউজারের সাউন্ড দিয়ে) — "in" = ইনকামিং, "out" = ডায়াল হচ্ছে */
function startRing(mode: "in" | "out"): () => void {
  let stopped = false;
  let ctx: AudioContext | null = null;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC(); ctx.resume?.().catch(() => {});
  } catch { return () => {}; }
  const beep = () => {
    if (stopped || !ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = "sine"; o.frequency.value = mode === "in" ? 880 : 440;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.55);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.6);
    } catch { /* ignore */ }
  };
  beep();
  const iv = setInterval(() => { beep(); if (mode === "in") try { navigator.vibrate?.([300, 150, 300]); } catch { /* ignore */ } }, mode === "in" ? 1800 : 3000);
  return () => { stopped = true; clearInterval(iv); try { ctx?.close(); } catch { /* ignore */ } };
}

const supported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== "undefined";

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
  const [info, setInfo] = useState<{ kind: Kind; peer: Peer | null } | null>(null);
  const [msg, setMsg] = useState("");
  const [secs, setSecs] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const incRef = useRef<CallInfo | null>(null);
  const S = useRef({
    pc: null as RTCPeerConnection | null, local: null as MediaStream | null, remote: null as MediaStream | null,
    id: 0, kind: "audio" as Kind, facing: "user" as "user" | "environment", iceIdx: 0, outbox: [] as string[], pending: [] as RTCIceCandidateInit[],
    poll: null as ReturnType<typeof setInterval> | null, flush: null as ReturnType<typeof setInterval> | null, timer: null as ReturnType<typeof setInterval> | null,
    disc: null as ReturnType<typeof setTimeout> | null, ringStop: null as (() => void) | null, startedAt: 0, ice: null as RTCIceServer[] | null,
  });

  const attach = () => {
    const s = S.current;
    if (remoteRef.current && s.remote) { if (remoteRef.current.srcObject !== s.remote) remoteRef.current.srcObject = s.remote; if (remoteRef.current.paused) remoteRef.current.play().catch(() => {}); }
    if (localRef.current && s.local && localRef.current.srcObject !== s.local) localRef.current.srcObject = s.local;
    setRemoteVideo(!!s.remote && s.remote.getVideoTracks().length > 0);
  };
  useEffect(() => { attach(); });

  const cleanup = () => {
    const s = S.current;
    [s.poll, s.flush, s.timer].forEach((t) => t && clearInterval(t));
    if (s.disc) clearTimeout(s.disc);
    s.poll = s.flush = s.timer = null; s.disc = null;
    s.ringStop?.(); s.ringStop = null;
    s.local?.getTracks().forEach((t) => t.stop());
    try { s.pc?.close(); } catch { /* ignore */ }
    s.pc = null; s.local = null; s.remote = null; s.id = 0; s.outbox = []; s.pending = []; s.iceIdx = 0; s.startedAt = 0;
    setMuted(false); setCamOff(false); setSecs(0); setRemoteVideo(false);
  };
  const reset = () => { cleanup(); incRef.current = null; setPhase("idle"); setInfo(null); setMsg(""); };
  const finish = (text: string) => {
    if (phaseRef.current === "idle" || phaseRef.current === "ended") return;
    cleanup(); setMsg(text); setPhase("ended");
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

  const makePc = async (): Promise<RTCPeerConnection> => {
    const s = S.current;
    if (!s.ice) {
      try { s.ice = (await api<{ ice_servers: RTCIceServer[] }>("/my/call/config", { silent: true })).ice_servers; }
      catch { s.ice = [{ urls: "stun:stun.l.google.com:19302" }]; }
    }
    const pc = new RTCPeerConnection({ iceServers: s.ice });
    s.pc = pc; s.remote = new MediaStream();
    pc.onicecandidate = (e) => { if (e.candidate) s.outbox.push(JSON.stringify(e.candidate.toJSON())); };
    pc.ontrack = (e) => {
      const rs = s.remote; if (!rs) return;
      const src = e.streams[0] ? e.streams[0].getTracks() : [e.track];
      src.forEach((t) => { if (!rs.getTracks().includes(t)) rs.addTrack(t); });
      attach();
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected") {
        if (s.disc) { clearTimeout(s.disc); s.disc = null; }
        if (phaseRef.current !== "active") {
          setPhase("active"); s.ringStop?.(); s.ringStop = null; s.startedAt = Date.now();
          s.timer = setInterval(() => setSecs(Math.floor((Date.now() - s.startedAt) / 1000)), 1000);
        }
      } else if (st === "disconnected") {
        if (!s.disc) s.disc = setTimeout(() => hang("সংযোগ কেটে গেছে"), 8000);
      } else if (st === "failed") {
        hang("সংযোগ করা যায়নি — নেটওয়ার্ক বদলে আবার চেষ্টা করুন");
      }
    };
    return pc;
  };

  const getMedia = async (kind: Kind): Promise<MediaStream | null> => {
    if (!supported()) { toast.error(window.isSecureContext ? "এই ব্রাউজারে কল সাপোর্ট নেই" : "কল করতে নিরাপদ সংযোগ (HTTPS) লাগে"); return null; }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: kind === "video" ? { facingMode: S.current.facing, width: { ideal: 960 }, height: { ideal: 540 } } : false,
      });
    } catch (e) {
      const n = (e as DOMException)?.name;
      toast.error(n === "NotAllowedError" ? "মাইক্রোফোন/ক্যামেরার অনুমতি দিন" : n === "NotFoundError" ? "মাইক্রোফোন/ক্যামেরা পাওয়া যায়নি" : "মাইক্রোফোন/ক্যামেরা চালু করা যায়নি");
      return null;
    }
  };

  const beginFlush = () => {
    const s = S.current; if (s.flush) clearInterval(s.flush);
    s.flush = setInterval(() => {
      if (!s.id || !s.outbox.length) return;
      const batch = s.outbox.splice(0, 20);
      post(`/my/call/${s.id}/ice`, { candidates: batch }, { silent: true }).catch(() => { s.outbox.unshift(...batch); });
    }, 600);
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
    }, 1000);
  };

  const startCall = useCallback<Ctx["startCall"]>(async (peerId, kind, pinfo) => {
    if (!user) { toast.error("কল করতে লগইন করুন"); return; }
    if (phaseRef.current !== "idle") return;
    const s = S.current; s.kind = kind; s.facing = "user";
    setInfo({ kind, peer: { id: peerId, name: pinfo?.name || "ইউজার", avatar: pinfo?.avatar } }); setMsg(""); setPhase("calling");
    const stream = await getMedia(kind);
    if (!stream) { reset(); return; }
    s.local = stream;
    try {
      const pc = await makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const r = await post<{ call: CallInfo }>(`/my/call/start/${encodeURIComponent(peerId)}`, { kind, offer: JSON.stringify({ type: offer.type, sdp: offer.sdp }) });
      s.id = r.call.id;
      if (r.call.peer) setInfo({ kind, peer: r.call.peer });
      s.ringStop = startRing("out"); beginPoll(); beginFlush();
    } catch (e) {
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
    }, 1500);
  };

  const accept = async () => {
    const s = S.current, inc = incRef.current;
    if (!inc || phaseRef.current !== "incoming") return;
    s.ringStop?.(); s.ringStop = null; s.facing = "user"; setPhase("connecting");
    const stream = await getMedia(inc.kind);
    if (!stream) { post(`/my/call/${inc.id}/end`, undefined, { silent: true }).catch(() => {}); reset(); return; }
    s.local = stream; s.id = inc.id;
    try {
      const pc = await makePc();
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await pc.setRemoteDescription(JSON.parse(inc.offer || "{}"));
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await post(`/my/call/${inc.id}/answer`, { answer: JSON.stringify({ type: ans.type, sdp: ans.sdp }) }, { silent: true });
      beginPoll(); beginFlush();
    } catch { hang("কল ধরা যায়নি"); }
  };
  const decline = () => { const id = S.current.id; if (id) post(`/my/call/${id}/end`, undefined, { silent: true }).catch(() => {}); reset(); };

  // ইনকামিং কল খোঁজা (লগইন থাকলে, ট্যাব খোলা থাকলে ৪ সেকেন্ডে একবার)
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
    const t = setInterval(check, 4000);
    document.addEventListener("visibilitychange", check);
    return () => { live = false; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, path]);

  useEffect(() => () => cleanup(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMute = () => { const t = S.current.local?.getAudioTracks()[0]; if (!t) return; t.enabled = !t.enabled; setMuted(!t.enabled); };
  const toggleCam = () => { const t = S.current.local?.getVideoTracks()[0]; if (!t) return; t.enabled = !t.enabled; setCamOff(!t.enabled); };
  const flip = async () => {
    const s = S.current; if (s.kind !== "video" || !s.local) return;
    const next = s.facing === "user" ? "environment" : "user";
    try {
      const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } });
      const nt = ns.getVideoTracks()[0];
      const sender = s.pc?.getSenders().find((x) => x.track?.kind === "video");
      await sender?.replaceTrack(nt);
      s.local.getVideoTracks().forEach((t) => { t.stop(); s.local?.removeTrack(t); });
      s.local.addTrack(nt); s.facing = next; setCamOff(false); attach();
    } catch { toast.error("ক্যামেরা বদলানো যায়নি"); }
  };

  const value = useMemo<Ctx>(() => ({ phase, startCall }), [phase, startCall]);
  const kind = info?.kind ?? "audio";
  const showRemote = kind === "video" && remoteVideo && (phase === "active" || phase === "connecting");
  const status = phase === "calling" ? "রিং হচ্ছে…" : phase === "incoming" ? (kind === "video" ? "ভিডিও কল আসছে…" : "অডিও কল আসছে…") : phase === "connecting" ? "সংযোগ হচ্ছে…" : phase === "active" ? mmss(secs) : msg;

  return (
    <CallCtx.Provider value={value}>
      {children}
      {phase !== "idle" && info && (
        <div className={`cl-root ${showRemote ? "show-remote" : ""}`} role="dialog" aria-modal="true" aria-label={kind === "video" ? "ভিডিও কল" : "অডিও কল"}>
          <video ref={remoteRef} className="cl-remote" autoPlay playsInline />
          <div className="cl-center">
            <div className={`cl-av ${phase === "calling" || phase === "incoming" ? "ring" : ""}`}><Avatar src={info.peer?.avatar} name={info.peer?.name} size={124} /></div>
            <h2>{info.peer?.name ?? "ইউজার"}</h2>
            <p className="cl-status" aria-live="polite">{kind === "video" ? "🎥 " : "📞 "}{status}</p>
          </div>
          {kind === "video" && phase !== "incoming" && phase !== "ended" && (
            <video ref={localRef} className={`cl-local ${camOff ? "off" : ""} ${S.current.facing === "user" ? "mirror" : ""}`} autoPlay playsInline muted />
          )}
          <div className="cl-bar">
            {phase === "incoming" ? (
              <>
                <button type="button" className="cl-btn red" onClick={decline} aria-label="কল কেটে দিন"><span>✕</span><small>কাটুন</small></button>
                <button type="button" className="cl-btn green" onClick={accept} aria-label="কল ধরুন"><span>{kind === "video" ? "🎥" : "📞"}</span><small>ধরুন</small></button>
              </>
            ) : phase !== "ended" ? (
              <>
                <button type="button" className={`cl-btn ${muted ? "on" : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "মাইক চালু করুন" : "মাইক বন্ধ করুন"}><span>{muted ? "🔇" : "🎙️"}</span><small>{muted ? "মিউট" : "মাইক"}</small></button>
                {kind === "video" && <button type="button" className={`cl-btn ${camOff ? "on" : ""}`} onClick={toggleCam} aria-pressed={camOff} aria-label={camOff ? "ক্যামেরা চালু করুন" : "ক্যামেরা বন্ধ করুন"}><span>{camOff ? "🚫" : "📷"}</span><small>ক্যামেরা</small></button>}
                {kind === "video" && <button type="button" className="cl-btn" onClick={flip} aria-label="ক্যামেরা ঘোরান"><span>🔄</span><small>ঘোরান</small></button>}
                <button type="button" className="cl-btn red" onClick={() => hang("কল শেষ")} aria-label="কল শেষ করুন"><span>📵</span><small>শেষ</small></button>
              </>
            ) : null}
          </div>
        </div>
      )}
    </CallCtx.Provider>
  );
}
