"use client";

import { Component, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, MeshDistortMaterial } from "@react-three/drei";
import type { ShapeId } from "@/lib/landingThemes";

type Cols = { a: string; b: string; c: string };

/** স্টার আকৃতির এক্সট্রুড জিওমেট্রি */
function useStarGeometry() {
  return useMemo(() => {
    const s = new THREE.Shape(); const pts = 5, R = 1.45, r = 0.65;
    for (let i = 0; i < pts * 2; i++) { const rad = i % 2 ? r : R, ang = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2; const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad; i ? s.lineTo(x, y) : s.moveTo(x, y); }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 4 });
    g.center(); return g;
  }, []);
}

const glossy = { metalness: 0.55, roughness: 0.18 } as const;

function MainShape({ shape, a, b, c }: { shape: ShapeId } & Cols) {
  const star = useStarGeometry();
  switch (shape) {
    case "gem": return (<group><mesh><icosahedronGeometry args={[1.3, 0]} /><meshStandardMaterial color={a} flatShading {...glossy} /></mesh><mesh scale={1.06}><icosahedronGeometry args={[1.3, 0]} /><meshBasicMaterial color={c} wireframe transparent opacity={0.55} /></mesh></group>);
    case "knot": return (<mesh><torusKnotGeometry args={[0.85, 0.3, 180, 28]} /><meshStandardMaterial color={b} {...glossy} /></mesh>);
    case "blob": return (<mesh><sphereGeometry args={[1.35, 64, 64]} /><MeshDistortMaterial color={a} distort={0.5} speed={2.2} roughness={0.15} metalness={0.35} /></mesh>);
    case "cube": return (
      <group>
        <mesh><boxGeometry args={[1.7, 1.7, 1.7]} /><meshStandardMaterial color={a} {...glossy} /></mesh>
        <mesh><boxGeometry args={[1.76, 1.76, 0.34]} /><meshStandardMaterial color={c} {...glossy} /></mesh>
        <mesh><boxGeometry args={[0.34, 1.76, 1.76]} /><meshStandardMaterial color={c} {...glossy} /></mesh>
        <mesh position={[0, 1.05, 0]} rotation={[0, 0, 0.5]}><torusGeometry args={[0.32, 0.1, 16, 40]} /><meshStandardMaterial color={b} {...glossy} /></mesh>
        <mesh position={[0, 1.05, 0]} rotation={[0, 0, -0.5]}><torusGeometry args={[0.32, 0.1, 16, 40]} /><meshStandardMaterial color={b} {...glossy} /></mesh>
      </group>);
    case "ring": return (
      <group>
        <mesh><torusGeometry args={[1.3, 0.2, 32, 120]} /><meshStandardMaterial color={a} {...glossy} /></mesh>
        <mesh rotation={[Math.PI / 2.4, 0.3, 0]}><torusGeometry args={[1.0, 0.15, 32, 100]} /><meshStandardMaterial color={b} {...glossy} /></mesh>
        <mesh rotation={[0.4, Math.PI / 2.6, 0]}><torusGeometry args={[0.7, 0.11, 32, 90]} /><meshStandardMaterial color={c} {...glossy} /></mesh>
      </group>);
    case "star": return (<mesh geometry={star}><meshStandardMaterial color={a} {...glossy} /></mesh>);
  }
}

/** ছোট ছোট রঙিন ভাসমান ৩ডি আকৃতি (কনফেত্তির মতো) */
function Bits({ cols, count }: { cols: Cols; count: number }) {
  const items = useMemo(() => {
    let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const palette = [cols.a, cols.b, cols.c, "#ffffff"];
    return Array.from({ length: count }, (_, i) => {
      const ang = (i / count) * Math.PI * 2 + rnd() * 0.6, rad = 2.3 + rnd() * 1.5;
      return { p: [Math.cos(ang) * rad, (rnd() - 0.5) * 3.2, (rnd() - 0.5) * 2.4] as [number, number, number], s: 0.12 + rnd() * 0.2, col: palette[i % palette.length], kind: i % 4, sp: 0.4 + rnd() * 0.9, ph: rnd() * 6 };
    });
  }, [cols.a, cols.b, cols.c, count]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((st, dt) => {
    refs.current.forEach((m, i) => { if (!m) return; const it = items[i]; m.rotation.x += dt * it.sp; m.rotation.y += dt * it.sp * 0.8; m.position.y = it.p[1] + Math.sin(st.clock.elapsedTime * it.sp + it.ph) * 0.25; });
  });
  return (
    <>{items.map((it, i) => (
      <mesh key={i} ref={(m) => { refs.current[i] = m; }} position={it.p} scale={it.s * 2.2}>
        {it.kind === 0 ? <octahedronGeometry args={[1]} /> : it.kind === 1 ? <sphereGeometry args={[0.8, 20, 20]} /> : it.kind === 2 ? <boxGeometry args={[1.2, 1.2, 1.2]} /> : <coneGeometry args={[0.9, 1.5, 5]} />}
        <meshStandardMaterial color={it.col} metalness={0.3} roughness={0.25} emissive={it.col} emissiveIntensity={0.18} />
      </mesh>
    ))}</>
  );
}

/** আঙুল/মাউসের অনুভূমিক টানে ঘোরে; উল্লম্ব সোয়াইপে পেজ স্ক্রল হয় (touch-action: pan-y) */
function Rig({ children, still }: { children: ReactNode; still: boolean }) {
  const g = useRef<THREE.Group>(null);
  const el = useThree((s) => s.gl.domElement);
  const d = useRef({ down: false, x: 0, y: 0, vy: 0, tx: 0 });
  useEffect(() => {
    const dn = (e: PointerEvent) => { d.current.down = true; d.current.x = e.clientX; d.current.y = e.clientY; };
    const mv = (e: PointerEvent) => {
      const s = d.current; if (!s.down) return;
      s.vy += (e.clientX - s.x) * 0.012; s.tx = THREE.MathUtils.clamp(s.tx + (e.clientY - s.y) * 0.006, -0.7, 0.7); s.x = e.clientX; s.y = e.clientY;
    };
    const up = () => { d.current.down = false; };
    el.addEventListener("pointerdown", dn); window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { el.removeEventListener("pointerdown", dn); window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, [el]);
  useFrame((_, dt) => {
    const m = g.current; if (!m) return; const s = d.current;
    m.rotation.y += s.vy + (still || s.down ? 0 : dt * 0.7); s.vy *= 0.92;
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, s.down ? s.tx : 0.15, 0.08);
  });
  return <group ref={g}>{children}</group>;
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { /* WebGL না চললে CSS অরব দেখায় */ }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}

export default function Scene3D({ shape, colors, active, still, small, fallback }: { shape: ShapeId; colors: Cols; active: boolean; still: boolean; small: boolean; fallback: ReactNode }) {
  return (
    <Boundary fallback={fallback}>
      <Canvas dpr={[1, small ? 1.25 : 1.6]} camera={{ position: [0, 0, 6], fov: 42 }} frameloop={active ? "always" : "never"} gl={{ antialias: !small, alpha: true, powerPreference: "low-power" }} style={{ touchAction: "pan-y" }}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 4, 5]} intensity={2.4} />
        <pointLight position={[-4, -2, 3]} intensity={70} color={colors.b} />
        <pointLight position={[4, 3, 2]} intensity={60} color={colors.c} />
        <Rig still={still}>
          <Float speed={still ? 0 : 1.6} rotationIntensity={0.25} floatIntensity={0.9}>
            <MainShape shape={shape} {...colors} />
          </Float>
        </Rig>
        <Bits cols={colors} count={small ? 6 : 12} />
      </Canvas>
    </Boundary>
  );
}
