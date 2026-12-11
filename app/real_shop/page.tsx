'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useAuth, useCart } from '@/components/Providers'; // সাইটের আসল কার্ট ও লগইন (ডাটাবেস)
import { api, compressImage, post } from '@/lib/client';
import { glSrc, mediaSrc } from '@/lib/media'; // সার্ভারের /storage ছবি → /api/media (CORS সহ), নইলে 3D টেক্সচারে ছবি আসে না

/* ============================ টাইপ ও ধ্রুবক ============================ */


type Product = { id: string; name: string; price: number; image: string; kind: string; color: number; slug?: string; reward?: number; stock?: number }; // slug = ডাটাবেসের পণ্য আইডি
type Sel = Product & { shop: string };
type CartItem = { id: string; name: string; price: number; image: string; kind: string; color: number; reward: number; count: number }; // id = ডাটাবেস slug
type Shop = { id: string; name: string; subtitle: string; x: number; z: number; accent: number; style: string; products: Product[]; remote?: boolean };
type Gender = 'male' | 'female';
type Profile = { name: string; photo: string; gender?: Gender };
type Box2 = { minX: number; maxX: number; minZ: number; maxZ: number };
type Slot = { x: number; y: number; z: number; ry: number; s: number };

const MAX_SHOPS = 120;
const LS_KEY = 'grand-mall-ls-v2';

/* দৈনিক টাস্ক: প্রতিদিন সর্বোচ্চ ৪টি, প্রতিটিতে পয়েন্ট; সবগুলো শেষ করলে বোনাস */
const TASKS: { id: string; title: string; pts: number }[] = [
  { id: 'shop', title: 'যেকোনো একটি দোকানে প্রবেশ করুন', pts: 200 },
  { id: 'view', title: 'একটি পণ্যে ক্লিক করে বিস্তারিত দেখুন', pts: 100 },
  { id: 'cart', title: 'কার্টে একটি পণ্য যোগ করুন', pts: 150 },
  { id: 'ride', title: 'বাইকে চড়ুন', pts: 150 },
];
const BONUS = 300;
const todayKey = () => new Date().toLocaleDateString('en-CA');

const KINDS: [string, string][] = [
  ['tshirt', 'টি-শার্ট'], ['jacket', 'জ্যাকেট'], ['sneaker', 'জুতা'], ['glasses', 'সানগ্লাস'],
  ['bag', 'ব্যাগ'], ['watch', 'ঘড়ি'], ['phone', 'ফোন'], ['camera', 'ক্যামেরা'],
  ['headphone', 'হেডফোন'], ['chair', 'চেয়ার'], ['lamp', 'ল্যাম্প'], ['plant', 'গাছ'],
  ['book', 'বই'], ['jar', 'মধু/জার'], ['chocolate', 'চকলেট'], ['sack', 'চালের বস্তা'],
  ['coffee', 'কফি'], ['bottle', 'বোতল'], ['box', 'গিফট বক্স'], ['frame', 'ছবির ফ্রেম'],
];

/* শেলফ ও টেবিলের স্লট — একটি দোকানে সর্বোচ্চ MAX_PRODUCTS টি পণ্য */
const SHELF_Y = [0.8, 2.0, 3.2, 4.4];
const TABLE_X = [-5.3, -1.8, 1.8, 5.3], TABLE_Z = [-3.5, 2.2];
const SLOTS: Slot[] = (() => {
  const a: Slot[] = [];
  TABLE_Z.forEach((z) => TABLE_X.forEach((x) => a.push({ x, y: 1.66, z, ry: 0, s: 1.35 })));
  for (const ti of [1, 2, 0, 3]) {
    const y = SHELF_Y[ti] + 0.04;
    for (let i = 0; i < 12; i++) {
      const z = -7.9 + i;
      a.push({ x: -8, y, z, ry: Math.PI / 2, s: 1 }, { x: 8, y, z, ry: -Math.PI / 2, s: 1 });
    }
    for (let i = 0; i < 13; i++) a.push({ x: -7.2 + i * 1.2, y, z: -9.1, ry: 0, s: 1 });
  }
  return a;
})();
const MAX_PRODUCTS = SLOTS.length;

const shopSlot = (k: number) => ({ x: k % 2 ? 17 : -17, z: -14 - Math.floor(k / 2) * 19 });
const nextSlots = (shops: Shop[], n: number) => {
  const used = new Set(shops.map((s) => `${s.x},${s.z}`));
  const out: { x: number; z: number }[] = [];
  for (let k = 0; k < MAX_SHOPS && out.length < n; k++) { const p = shopSlot(k); if (!used.has(`${p.x},${p.z}`)) out.push(p); }
  return out;
};

/* ============================ ডেমো ডেটা জেনারেটর ============================ */
const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=80`;
const taka = (n: number) => '৳' + n.toLocaleString();
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const IMG: Record<string, string> = {
  tshirt: u('photo-1521572163474-6864f9cf17ab'), jacket: u('photo-1551488831-00ddcb6c6bd3'), glasses: u('photo-1511499767150-a48a237f0083'),
  sneaker: u('photo-1542291026-7eec264c27ff'), watch: u('photo-1523275335684-37898b6baf30'), camera: u('photo-1516035069371-29a1b244cc32'),
  headphone: u('photo-1505740420928-5e560c06d30e'), phone: u('photo-1511707171634-5f897ff02aa9'), chair: u('photo-1598300042247-d088f8ab3a91'),
  lamp: u('photo-1507473885765-e6ed057f782c'), jar: u('photo-1471943311424-646960669fbc'), chocolate: u('photo-1548907040-4d42c6d3a0b0'),
  sack: u('photo-1586201375761-83865001e31c'), coffee: u('photo-1495474472287-4d71bcdd2085'),
  bag: u('photo-1584917865442-de89df76afd3'), plant: u('photo-1485955900006-10f4d324d411'), book: u('photo-1544716278-ca5e3f4abd8c'),
  bottle: u('photo-1600271886742-f049cd451bba'), box: u('photo-1513885535751-8b9238bd345a'), frame: u('photo-1513519245088-0e12902e5a38'),
};
const STYLE_KINDS: Record<string, string[]> = {
  fashion: ['tshirt', 'jacket', 'sneaker', 'glasses', 'bag', 'watch'],
  tech: ['phone', 'watch', 'camera', 'headphone'],
  home: ['chair', 'lamp', 'plant', 'book', 'jar'],
  market: ['jar', 'chocolate', 'sack', 'coffee', 'bottle', 'box'],
};
const BASE: Record<string, string> = { tshirt: 'T-Shirt', jacket: 'Jacket', sneaker: 'Sneaker', glasses: 'Sunglasses', bag: 'Handbag', watch: 'Smart Watch', phone: 'Smartphone', camera: 'Camera', headphone: 'Headphones', chair: 'Chair', lamp: 'Table Lamp', plant: 'Indoor Plant', book: 'Notebook', jar: 'Honey Jar', chocolate: 'Chocolate', sack: 'Rice 5KG', coffee: 'Coffee', bottle: 'Juice Bottle', box: 'Gift Box', frame: 'Photo Frame' };
const BASEP: Record<string, number> = { tshirt: 1200, jacket: 4500, sneaker: 3800, glasses: 2200, bag: 3500, watch: 4200, phone: 38000, camera: 52000, headphone: 5200, chair: 7500, lamp: 2800, plant: 900, book: 450, jar: 900, chocolate: 600, sack: 1700, coffee: 1250, bottle: 350, box: 800, frame: 1500 };

/* ছবি লোড না হলে ফলব্যাক: নামসহ রঙিন কার্ড */
const ph = (kind: string, c = 0x334155, label?: string) => {
  const t = (label ?? BASE[kind] ?? 'Product').replace(/[<>&]/g, '');
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="500">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hex(c)}"/><stop offset="1" stop-color="#0b1220"/></linearGradient></defs>
      <rect width="600" height="500" fill="url(#g)"/>
      <text x="300" y="270" font-family="Arial" font-weight="800" font-size="52" fill="#fff" text-anchor="middle">${t}</text>
    </svg>`);
};

const ADJ = ['Classic', 'Premium', 'Urban', 'Royal', 'Eco', 'Ultra', 'Smart', 'Modern', 'Elite', 'Fresh'];
const PAL = [0xef4444, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xec4899, 0x0ea5e9, 0x14b8a6, 0xf97316, 0x64748b, 0x1e293b, 0xf1f5f9];
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const genProducts = (style: string, n: number, seed: number, pre: string): Product[] => {
  const r = rng(seed), kinds = STYLE_KINDS[style] ?? STYLE_KINDS.market;
  return Array.from({ length: Math.min(n, MAX_PRODUCTS) }, (_, i) => {
    const kind = kinds[i % kinds.length], color = PAL[Math.floor(r() * PAL.length)];
    const price = Math.round((BASEP[kind] * (0.6 + r() * 1.2)) / 10) * 10;
    return { id: `${pre}${i}`, name: `${ADJ[Math.floor(r() * ADJ.length)]} ${BASE[kind]} ${i + 1}`, price, image: IMG[kind] ?? ph(kind, color), kind, color };
  });
};
const SHOP_A = ['NOVA1-999', 'ZEN', 'ROYAL', 'URBAN', 'PRIME', 'LUXE', 'SKY', 'METRO', 'ALPHA', 'BLUE', 'GOLDEN', 'SMART', 'FRESH', 'MEGA', 'ELITE'];
const SHOP_B: Record<string, string> = { fashion: 'FASHION', tech: 'TECH', home: 'HOME', market: 'MART' };
const SHOP_SUB: Record<string, string> = { fashion: 'Premium Fashion', tech: 'Smart Devices', home: 'Furniture & Decor', market: 'Grocery & Food' };
const genShop = (i: number, slot: { x: number; z: number }, nProducts: number): Shop => {
  const style = Object.keys(STYLE_KINDS)[i % 4], r = rng(i * 977 + 13);
  return { id: `d${i}-${Date.now().toString(36)}`, name: `${SHOP_A[Math.floor(r() * SHOP_A.length)]} ${SHOP_B[style]} ${i + 1}`, subtitle: SHOP_SUB[style], ...slot, accent: PAL[(i * 5 + 1) % (PAL.length - 1)], style, products: genProducts(style, nProducts, i * 31 + 7, `d${i}p`) };
};

/* ============================ JSON ইমপোর্ট (দোকান ও পণ্য ডাইনামিক) ============================ */
type RawProduct = { id?: string | number; name?: string; price?: number | string; image?: string; kind?: string; color?: string | number; reward?: number | string; stock?: number | string };
type RawShop = { id?: string | number; name?: string; subtitle?: string; style?: string; accent?: string | number; products?: RawProduct[] };
const toNum = (v: unknown, d: number) => {
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'string') { const m = v.trim().replace('#', '').replace(/^0x/i, ''); if (/^[0-9a-f]{6}$/i.test(m)) return parseInt(m, 16); }
  return d;
};
/* দাম পড়া: 1200, "1200", "1,200", "৳1200", "১২০০" সবই চলবে */
const BN = '০১২৩৪৫৬৭৮৯';
const toPrice = (v: unknown) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/[^\d.]/g, '');
  return Number(s);
};
const SAMPLE_JSON = JSON.stringify([
  { name: 'DEMO STORE', subtitle: 'JSON থেকে তৈরি', style: 'fashion', accent: '#e11d48', products: [
    { name: 'ডেনিম জ্যাকেট-999' , price: 3200, kind: 'jacket', color: '#2563eb', image: IMG.jacket },
    { name: 'স্পোর্টস জুতা', price: 2800, kind: 'sneaker', color: '#ef4444', image: IMG.sneaker },
    { name: 'নিজের ছবির পণ্য', price: 999, image: 'https://example.com/apnar-chobi.jpg' },
  ] },
  { name: 'BOOK CORNER', subtitle: 'বই ও খাতা', style: 'home', accent: '#0ea5e9', products: [
    { name: 'গল্পের বই', price: 450, kind: 'book', image: IMG.book },
    { name: 'টেবিল ল্যাম্প', price: 1800, kind: 'lamp', image: IMG.lamp },
  ] },
], null, 2);

// ================= লাইভ ডেটা (API থেকে রিয়েলটাইম লোড) =================
// দোকানের নাম ও সব পণ্যের ডেটা এখন শুধু API থেকে আসে (পেজ চলা অবস্থাতেই, প্রতি LIVE_MS পরপর পরিবর্তন খোঁজা হয়):
//   GET {API_BASE}/api/shops    → দোকানের তালিকা (id, name, subtitle, style, accent)
//   GET {API_BASE}/api/products → পণ্যের তালিকা (প্রতিটিতে shopId দিয়ে দোকানের সাথে জোড়া)
// .env.local ফাইলে সেট করুন:
//   NEXT_PUBLIC_API_BASE=https://your-api.com
//   NEXT_PUBLIC_API_KEY=   (দরকার হলে; Bearer টোকেন হিসেবে যাবে)
// style: fashion | tech | home | market
// kind : tshirt jacket sneaker glasses bag watch phone camera headphone chair lamp plant book jar chocolate sack coffee bottle box frame
// image: যেকোনো ছবির লিংক (https://...)। না দিলে kind অনুযায়ী ডিফল্ট ছবি বসে।
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? '';
const DATA_URLS = { shops: `${API_BASE}/api/shops`, products: `${API_BASE}/api/products?sort=newest` }; // newest: নতুন আপলোড করা পণ্য আগে — শেলফ ভরে গেলেও নতুন পণ্যের ছবি বাদ পড়ে না
const LIVE_MS = 5000;
const SHIP_FEE = Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 60); // শুধু দেখানোর জন্য; আসল চার্জ সার্ভার ঠিক করে
const nowStr = () => new Date().toLocaleTimeString('en-GB');
type JsonShop = { id: string | number; name: string; subtitle?: string; style?: string; accent?: string | number; products?: RawProduct[] };
type JsonProduct = RawProduct & { shopId: string | number };
/* [...], {shops:[...]}, {data:[...]}, {items:[...]}, {results:[...]} সব ফরম্যাট চলবে */
const unwrap = (v: unknown, key: string): unknown[] => {
  if (Array.isArray(v)) return v;
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const inner = o[key] ?? o.data ?? o.items ?? o.results;
  return Array.isArray(inner) ? inner : [];
};
/* shopId ও id সংখ্যা/স্ট্রিং যা-ই হোক, স্ট্রিং বানিয়ে মেলানো হয় */
const buildMallData = (shopList: JsonShop[], productList: JsonProduct[]): RawShop[] => {
  const by = new Map<string, RawProduct[]>();
  productList.forEach((p) => {
    if (!p || typeof p !== 'object') return;
    const k = String(p.shopId ?? (p as { shop_id?: unknown }).shop_id);
    const a = by.get(k);
    if (a) a.push(p); else by.set(k, [p]);
  });
  return shopList
    .filter((sh) => sh && typeof sh === 'object')
    .map((sh) => { const k = String(sh.id); return { ...sh, id: k, products: [...(sh.products ?? []), ...(by.get(k) ?? [])] }; });
};
const hashStr = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h); };
/* শুধু API থেকে দোকান ও পণ্য আনা হয় (১০ সেকেন্ডের টাইমআউটসহ) */
const loadRemote = async (): Promise<{ raw: RawShop[]; ver: string } | null> => {
  const get = async (url: string) => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`, {
        cache: 'no-store', signal: ctl.signal,
        headers: API_KEY ? { Authorization: `Bearer ${API_KEY}` } : undefined,
      });
      if (!res.ok) throw new Error(String(res.status));
      return await res.json();
    } finally { clearTimeout(to); }
  };
  try {
    const [sh, pr] = await Promise.all([get(DATA_URLS.shops), get(DATA_URLS.products)]);
    const raw = buildMallData(unwrap(sh, 'shops') as JsonShop[], unwrap(pr, 'products') as JsonProduct[]);
    if (!raw.length) return null;
    return { raw, ver: hashStr(JSON.stringify(raw)) };
  } catch { return null; }
};

/* raw JSON → Shop[]। একই নামের দোকান থাকলে সেখানে পণ্য যোগ হয়, না থাকলে নতুন দোকান */
const normalizeShops = (raw: unknown, existing: Shop[], replace: boolean) => {
  const wrapped = raw && typeof raw === 'object' ? (raw as { shops?: unknown }).shops : undefined;
  const list = Array.isArray(raw) ? raw : Array.isArray(wrapped) ? wrapped : null;
  if (!list) throw new Error('JSON অবশ্যই দোকানের অ্যারে [ {...}, {...} ] হতে হবে');
  const base: Shop[] = replace ? [] : [...existing];
  const stamp = Date.now().toString(36);
  let added = 0, products = 0;
  (list as RawShop[]).forEach((r, si) => {
    if (!r || typeof r !== 'object') return;
    const name = String(r.name ?? '').trim().slice(0, 60);
    if (!name) return;
    let idx = base.findIndex((x) => x.name === name), shop: Shop;
    if (idx >= 0) { shop = { ...base[idx], products: [...base[idx].products] }; base[idx] = shop; }
    else {
      if (base.length >= MAX_SHOPS) return;
      const slot = nextSlots(base, 1)[0]; if (!slot) return;
      const style = r.style && STYLE_KINDS[r.style] ? r.style : 'market';
      shop = { id: r.id != null && String(r.id) !== '' ? String(r.id) : `j${stamp}${si}`, name, subtitle: String(r.subtitle ?? '').slice(0, 64), ...slot, accent: toNum(r.accent, PAL[(base.length * 5 + 1) % (PAL.length - 1)]), style, products: [] };
      idx = base.push(shop) - 1; added++;
    }
    const kinds = STYLE_KINDS[shop.style] ?? STYLE_KINDS.market;
    (Array.isArray(r.products) ? r.products : []).forEach((p, pi) => {
      if (!p || typeof p !== 'object' || shop.products.length >= MAX_PRODUCTS) return;
      const pname = String(p.name ?? '').trim(), price = toPrice(p.price);
      if (!pname || !(price > 0)) return;
      const kind = p.kind && KINDS.some(([k]) => k === p.kind) ? p.kind : kinds[pi % kinds.length];
      const color = toNum(p.color, PAL[pi % PAL.length]);
      const image = typeof p.image === 'string' && p.image.trim() ? mediaSrc(p.image.trim(), API_BASE) : IMG[kind] ?? ph(kind, color, pname);
      shop.products.push({ id: `${shop.id}_${p.id ?? `p${shop.products.length}`}${replace ? '' : `_${stamp}${pi}`}`, name: pname.slice(0, 40), price, image, kind, color,
        slug: replace && p.id != null ? String(p.id) : undefined, reward: Number(p.reward) || 0, stock: p.stock == null || p.stock === '' ? undefined : Number(p.stock) });
      products++;
    });
  });
  return { shops: base, added, products };
};
/* লাইভ ডেটা + ব্যবহারকারীর নিজের যোগ করা দোকান মিলিয়ে নতুন তালিকা */
const mergeRemote = (_existing: Shop[], raw: RawShop[]): Shop[] =>
  normalizeShops(raw, [], true).shops.map((x) => ({ ...x, remote: true })); // শুধু API-র দোকান/পণ্য — নিজস্ব বা লোকাল ডেটা মেশানো হয় না


const fileToDataUrl = (file: File, max: number) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onerror = () => rej(new Error('read'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('img'));
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });

/* ============================ শেয়ার্ড ক্যাশ (জিওমেট্রি / ম্যাটেরিয়াল / টেক্সচার) ============================ */
const GC = new Map<string, THREE.BufferGeometry>();
const G = (k: string, f: () => THREE.BufferGeometry) => { let g = GC.get(k); if (!g) { g = f(); g.userData.keep = true; GC.set(k, g); } return g; };
const bx = (w: number, h: number, d: number) => G(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const cy = (a: number, b: number, h: number, s = 16) => G(`c${a}_${b}_${h}_${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
const sp = (r: number, w = 14, h = 10) => G(`s${r}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h));
const to = (r: number, t: number, arc = Math.PI * 2) => G(`t${r}_${t}_${arc}`, () => new THREE.TorusGeometry(r, t, 8, 22, arc));
const cp = (r: number, l: number) => G(`p${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 12));
const pl = (w: number, h: number) => G(`pl${w}_${h}`, () => new THREE.PlaneGeometry(w, h));

const MC = new Map<string, THREE.MeshStandardMaterial>();
const M = (c: number, r = 0.6, m = 0.1, e = 0, ei = 0) => {
  const k = `${c}|${r}|${m}|${e}|${ei}`; let x = MC.get(k);
  if (!x) { x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: ei }); x.userData.keep = true; MC.set(k, x); }
  return x;
};
const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const TXC = new Map<string, THREE.CanvasTexture>();
const tileTex = (a: string, b: string, rx: number, ry: number) => {
  const k = `${a}${b}${rx}${ry}`; let t = TXC.get(k);
  if (!t) {
    t = canvasTex(256, 256, (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.fillStyle = b; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); x.strokeStyle = 'rgba(0,0,0,.12)'; x.strokeRect(0, 0, 256, 256); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.userData.keep = true; TXC.set(k, t);
  }
  return t;
};
/* রিয়েলিস্টিক ফ্লোর: দাগ/ধুলোর ছাপ — রাফনেস ম্যাপ (সবুজ চ্যানেল), তাই কোথাও বেশি চকচকে কোথাও ম্যাট */
const grimeTex = (rx: number, ry: number) => {
  const k = `grime${rx}_${ry}`; let t = TXC.get(k);
  if (!t) {
    t = canvasTex(256, 256, (x) => {
      x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i++) {
        const cx = Math.random() * 256, cy0 = Math.random() * 256, r = 10 + Math.random() * 38, dark = Math.random() < 0.7, a = 0.05 + Math.random() * 0.13;
        for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
          const gx = cx + ox, gy = cy0 + oy; if (gx < -r || gx > 256 + r || gy < -r || gy > 256 + r) continue;
          const g = x.createRadialGradient(gx, gy, 0, gx, gy, r);
          g.addColorStop(0, dark ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 0.8})`); g.addColorStop(1, 'rgba(128,128,128,0)');
          x.fillStyle = g; x.fillRect(gx - r, gy - r, r * 2, r * 2);
        }
      }
      for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    });
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.userData.keep = true; TXC.set(k, t);
  }
  return t;
};
const slatTex = () => {
  let t = TXC.get('slat');
  if (!t) {
    t = canvasTex(256, 64, (x) => { x.fillStyle = '#1f1710'; x.fillRect(0, 0, 256, 64); for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#4a3626' : '#2a2018'; x.fillRect(k * 16, 0, 11, 64); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.userData.keep = true; TXC.set('slat', t);
  }
  return t;
};
/* বাস্তবসম্মত রাস্তার পিচ, ফুটপাতের পেভার ও ডোরাকাটা শামিয়ানা */
const asphaltTex = (rx: number, ry: number) => {
  const k = `asph${rx}_${ry}`; let t = TXC.get(k);
  if (!t) {
    const rn = rng(3);
    t = canvasTex(512, 512, (x) => {
      x.fillStyle = '#2b2e35'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 9000; i++) { const v = 30 + Math.floor(rn() * 40); x.fillStyle = `rgba(${v},${v},${v + 4},${0.25 + rn() * 0.4})`; x.fillRect(rn() * 512, rn() * 512, 1 + rn() * 2, 1 + rn() * 2); }
      for (let i = 0; i < 6; i++) { const cx = rn() * 512, cy2 = rn() * 512, r = 40 + rn() * 90, gr = x.createRadialGradient(cx, cy2, 0, cx, cy2, r); gr.addColorStop(0, 'rgba(10,10,12,.35)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); x.fillStyle = gr; x.fillRect(cx - r, cy2 - r, r * 2, r * 2); }
      x.strokeStyle = 'rgba(8,8,10,.55)'; x.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { let px = rn() * 512, py = rn() * 512; x.beginPath(); x.moveTo(px, py); for (let n = 0; n < 8; n++) { px += (rn() - 0.4) * 40; py += (rn() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.userData.keep = true; TXC.set(k, t);
  }
  return t;
};
const paverTex = (rx: number, ry: number) => {
  const k = `pave${rx}_${ry}`; let t = TXC.get(k);
  if (!t) {
    const rn = rng(5);
    t = canvasTex(256, 256, (x) => {
      x.fillStyle = '#3b3b40'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { const v = 130 + Math.floor(rn() * 40), off = r % 2 ? 16 : 0; x.fillStyle = `rgb(${v},${v - 4},${v - 12})`; x.fillRect(c * 32 + off + 1, r * 16 + 1, 30, 14); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.userData.keep = true; TXC.set(k, t);
  }
  return t;
};
const AWNC = new Map<number, THREE.MeshStandardMaterial>();
const awnMat = (accent: number) => {
  let m = AWNC.get(accent);
  if (!m) {
    const t = canvasTex(64, 16, (x) => { for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? '#f8fafc' : hex(accent); x.fillRect(j * 8, 0, 8, 16); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); t.userData.keep = true;
    m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); m.userData.keep = true; AWNC.set(accent, m);
  }
  return m;
};
const signTexture = (title: string, sub: string, accent: number) => canvasTex(1024, 280, (x) => {
  x.fillStyle = '#07111f'; x.fillRect(0, 0, 1024, 280); x.fillStyle = hex(accent); x.fillRect(0, 250, 1024, 30);
  x.fillStyle = '#fff'; x.font = '900 86px Arial'; x.textAlign = 'center'; x.fillText(title, 512, 125, 960);
  x.fillStyle = '#b9c6d8'; x.font = '500 36px Arial'; x.fillText(sub, 512, 190, 960);
});

const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
  const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.scale.set(sx, sy, sz); k.rotation.set(rx, ry, rz); p.add(k); return k;
};
const disposeTree = (root: THREE.Object3D) => root.traverse((o) => {
  const m = o as THREE.Mesh;
  if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  if (m.geometry && !(o as THREE.Sprite).isSprite && !m.geometry.userData.keep) m.geometry.dispose();
  const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
  mats.forEach((mm) => {
    if (mm.userData.keep) return;
    const mp = (mm as THREE.MeshBasicMaterial).map;
    if (mp && !mp.userData.keep) mp.dispose();
    mm.dispose();
  });
});

/* পণ্যের ছবির কার্ড — একই ছবির জন্য একটাই ম্যাটেরিয়াল/টেক্সচার (শেয়ার্ড) */
const PHC = new Map<string, THREE.MeshBasicMaterial>();
const photoMat = (p: { image: string; kind: string; color: number; name: string }, tl: THREE.TextureLoader) => {
  const key = p.image || p.kind + p.color;
  let m = PHC.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ toneMapped: false });
    m.userData.keep = true;
    const setT = (t: THREE.Texture) => { t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; m!.map = t; m!.needsUpdate = true; };
    // ১) প্রক্সি/নিজের মিডিয়া (CORS ঠিক) → ২) সরাসরি লিংক → ৩) রঙিন প্লেসহোল্ডার
    const phd = () => tl.load(ph(p.kind, p.color, p.name), setT);
    if (!p.image) phd(); else tl.load(glSrc(p.image, API_BASE), setT, undefined, () => (glSrc(p.image, API_BASE) !== p.image ? tl.load(p.image, setT, undefined, phd) : phd()));
    PHC.set(key, m);
  }
  return m;
};

const LBC = new Map<string, THREE.MeshBasicMaterial>();
const labelMat = (p: { id: string; name: string; price: number; kind: string; color: number }) => {
  const key = `${p.id}|${p.name}|${p.price}`;
  let m = LBC.get(key);
  if (!m) {
    const t = canvasTex(512, 256, (x) => {
      const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#16213a'); gr.addColorStop(1, '#070d1a');
      x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
      x.fillStyle = hex(p.color); x.fillRect(0, 0, 512, 10);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#fff'; x.font = '800 54px Arial'; x.fillText(p.name, 256, 84, 470);
      x.fillStyle = '#facc15'; x.font = '900 78px Arial'; x.fillText(taka(p.price), 256, 172, 440);
    });
    t.userData.keep = true;
    m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.userData.keep = true; LBC.set(key, m);
  }
  return m;
};

/* ============================ মানুষ (বাস্তবসম্মত কার্টুন) ============================ */
type HumanOpts = {
  shirt?: number; pants?: number; skin?: number; hair?: number; shoe?: number;
  style?: 'short' | 'long' | 'bun' | 'cap' | 'bald' | 'hijab' | 'topi';
  outfit?: 'casual' | 'panjabi' | 'dress';
  female?: boolean; glasses?: boolean; beard?: boolean; longSleeve?: boolean; bag?: number;
};
function buildHuman(o: HumanOpts = {}) {
  const outfit = o.outfit ?? 'casual', fem = !!o.female, H = Math.PI / 2, st = o.style ?? 'short';
  const skin = M(o.skin ?? 0xc98262, 0.55, 0), shirt = M(o.shirt ?? 0x2563eb, 0.6, 0);
  const pants = M(o.pants ?? (outfit === 'panjabi' ? 0xf1ece0 : 0x1e293b), 0.7, 0), hair = M(o.hair ?? 0x17120f, 0.45, 0.1);
  const dark = M(0x0a0a0a, 0.5, 0.1), white = M(0xffffff, 0.3, 0), lip = M(0xb4534b, 0.5, 0), sole = M(0x1f2937, 0.8, 0);
  const shoe = M(o.shoe ?? (outfit === 'panjabi' ? 0x6b4a2e : 0xf1f5f9), 0.5, 0.1);
  const sleeve = o.longSleeve || outfit === 'panjabi' ? shirt : skin;
  const group = new THREE.Group(), root = new THREE.Group(), up = new THREE.Group(); group.add(root); root.add(up);

  /* ধড়, কোমর ও পোশাক */
  add(up, cp(0.36, 0.46), shirt, 0, 2.4, 0, fem ? 0.9 : 1, 1, 0.6);
  add(root, sp(0.3), fem || outfit !== 'casual' ? shirt : pants, 0, 1.75, 0, 1.12, 0.62, 0.78);
  if (outfit === 'dress' && fem) add(root, cy(0.3, 0.6, 1.15, 22), shirt, 0, 1.38, 0);
  else if (outfit === 'panjabi') add(root, cy(0.38, 0.44, 1.0, 22), shirt, 0, 1.95, 0, 1, 1, 0.72);
  else if (fem) add(root, cy(0.3, 0.52, 0.7, 20), shirt, 0, 1.62, 0);
  else { add(root, bx(0.74, 0.08, 0.46), dark, 0, 1.9, 0); add(root, bx(0.1, 0.1, 0.05), M(0xfacc15, 0.3, 0.8), 0, 1.9, -0.24); }
  add(up, cy(0.1, 0.12, 0.22, 12), skin, 0, 3.08, 0);
  add(up, to(0.13, 0.035), shirt, 0, 2.97, 0, 1, 1, 1, H);

  /* হাত: কাঁধ → কনুই → কবজি */
  const arm = (s2: number) => {
    const a = new THREE.Group(); a.position.set(s2 * (fem ? 0.48 : 0.52), 2.8, 0); up.add(a);
    add(a, sp(0.14), shirt); add(a, cp(0.11, 0.26), shirt, 0, -0.24, 0);
    const f = new THREE.Group(); f.position.y = -0.46; a.add(f);
    add(f, cp(0.085, 0.28), sleeve, 0, -0.17, 0);
    add(f, sp(0.09), skin, 0, -0.45, 0, 0.85, 1.15, 0.7); add(f, sp(0.035), skin, -s2 * 0.06, -0.42, -0.04);
    return { a, f };
  };
  /* পা: নিতম্ব → হাঁটু → গোড়ালি */
  const leg = (s2: number) => {
    const l = new THREE.Group(); l.position.set(s2 * 0.2, 1.72, 0); root.add(l);
    const lm = fem ? skin : pants;
    add(l, cp(0.14, 0.52), lm, 0, -0.4, 0);
    const k = new THREE.Group(); k.position.y = -0.78; l.add(k);
    add(k, cp(0.11, 0.5), lm, 0, -0.4, 0);
    if (!fem) add(k, to(0.115, 0.02), dark, 0, -0.74, 0, 1, 1, 1, H);
    add(k, bx(0.27, 0.14, 0.54), shoe, 0, -0.82, -0.1); add(k, sp(0.14, 10, 8), shoe, 0, -0.83, -0.36, 1, 0.55, 0.8);
    add(k, bx(0.28, 0.05, 0.56), sole, 0, -0.915, -0.1);
    return { l, k };
  };
  const AL = arm(-1), AR = arm(1), LL = leg(-1), LR = leg(1);

  /* মাথা */
  const head = new THREE.Group(); head.position.set(0, 3.42, 0); head.scale.setScalar(0.9); up.add(head);
  add(head, sp(0.3, 24, 18), skin, 0, 0, 0, 0.9, 1.08, 0.98);
  const faceBits: THREE.Object3D[] = []; // চোখ/নাক/মুখ — প্রোফাইল ছবি বসলে লুকানো হয়
  for (const s2 of [-1, 1]) {
    add(head, sp(0.05), skin, s2 * 0.27, -0.02, 0.0, 0.6, 1, 0.8);
    faceBits.push(add(head, sp(0.055), white, s2 * 0.105, 0.05, -0.252, 1, 0.8, 0.5), add(head, sp(0.03), dark, s2 * 0.105, 0.05, -0.28, 1, 1, 0.5));
    faceBits.push(add(head, bx(0.1, 0.018, 0.02), hair, s2 * 0.105, 0.14, -0.265, 1, 1, 1, 0, 0, s2 * 0.12));
    if (o.glasses) faceBits.push(add(head, to(0.075, 0.01), dark, s2 * 0.105, 0.05, -0.285));
  }
  if (o.glasses) faceBits.push(add(head, bx(0.06, 0.012, 0.012), dark, 0, 0.06, -0.285));
  faceBits.push(add(head, sp(0.04), skin, 0, -0.03, -0.285, 1, 1.1, 1), add(head, to(0.065, 0.012, Math.PI), lip, 0, -0.1, -0.27, 1, 1, 0.5, 0, 0, Math.PI));
  if (o.beard) { faceBits.push(add(head, sp(0.2, 14, 10), hair, 0, -0.13, -0.1, 0.95, 0.8, 0.55), add(head, bx(0.12, 0.025, 0.03), hair, 0, -0.06, -0.295)); }
  const capG = G('hcap', () => new THREE.SphereGeometry(0.315, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
  if (st === 'hijab') {
    add(head, capG, hair, 0, 0.03, 0.02, 1.0, 1.12, 1.04); add(head, sp(0.31, 18, 14), hair, 0, -0.03, 0.12, 1.0, 1.12, 0.95); add(head, cp(0.27, 0.34), hair, 0, -0.36, 0.1, 1.05, 1, 0.8);
  } else if (st !== 'bald') {
    add(head, capG, st === 'cap' ? shirt : hair, 0, 0.02, 0.03, 0.93, 1.1, 1);
    if (st === 'short' || st === 'bun' || st === 'topi') add(head, sp(0.29, 14, 10), hair, 0, -0.02, 0.08, 0.92, 1, 0.9);
    if (st === 'long') { add(head, sp(0.29, 14, 10), hair, 0, -0.02, 0.08, 0.92, 1, 0.9); add(head, cp(0.24, 0.5), hair, 0, -0.38, 0.15, 1, 1, 0.55); }
    if (st === 'bun') add(head, sp(0.12), hair, 0, 0.36, 0.1);
    if (st === 'cap') add(head, bx(0.4, 0.03, 0.28), shirt, 0, 0.12, -0.3);
    if (st === 'topi') add(head, sp(0.2, 14, 10), M(0xf8fafc, 0.8, 0), 0, 0.25, 0.02, 1, 0.5, 1);
  }

  /* হাতে শপিং ব্যাগ */
  let bagG: THREE.Group | null = null;
  if (o.bag != null) {
    bagG = new THREE.Group(); bagG.position.y = -0.47; AR.f.add(bagG);
    add(bagG, bx(0.3, 0.38, 0.14), M(o.bag, 0.7, 0.05), 0, -0.3, 0); add(bagG, to(0.09, 0.012, Math.PI), dark, 0, -0.1, 0);
  }

  /* নাম ট্যাগ */
  const nm: { chest?: THREE.Mesh; tag?: THREE.Sprite; face?: THREE.Mesh<THREE.SphereGeometry, THREE.Material> } = {};
  const setName = (name: string, photo?: string) => {
    const make = (w: number, h: number, img?: HTMLImageElement) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d')!;
      x.fillStyle = 'rgba(5,11,22,.85)'; x.fillRect(0, 0, w, h);
      const r = h / 2 - 8;
      x.save(); x.beginPath(); x.arc(h / 2, h / 2, r, 0, 7); x.clip();
      if (img) { const s2 = Math.min(img.width, img.height); x.drawImage(img, (img.width - s2) / 2, (img.height - s2) / 2, s2, s2, h / 2 - r, h / 2 - r, r * 2, r * 2); }
      else { x.fillStyle = '#38bdf8'; x.fillRect(0, 0, h, h); }
      x.restore();
      x.fillStyle = '#fff'; x.font = `800 ${h * 0.4}px Arial`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(name, h + 4, h / 2 + 2, w - h - 14);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const apply = (img?: HTMLImageElement) => {
      const ct = make(256, 96, img), tt = make(512, 128, img);
      if (!nm.chest || !nm.tag) {
        nm.chest = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: ct }));
        nm.chest.position.set(0, 2.5, -0.245); nm.chest.rotation.y = Math.PI; up.add(nm.chest);
        nm.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, depthTest: false }));
        nm.tag.scale.set(1.78, 0.44, 1); nm.tag.position.y = 0.68; nm.tag.renderOrder = 10; head.add(nm.tag);
      } else {
        const cm = nm.chest.material as THREE.MeshBasicMaterial, tm = nm.tag.material as THREE.SpriteMaterial;
        cm.map?.dispose(); cm.map = ct; tm.map?.dispose(); tm.map = tt;
      }
    };
    /* কার্টুনের মুখে প্রোফাইল ছবি বসানো (ছবি না থাকলে/লোড না হলে আগের কার্টুন-মুখই থাকে) */
    const applyFace = (img?: HTMLImageElement) => {
      if (nm.face) { head.remove(nm.face); const fm = nm.face.material as THREE.MeshBasicMaterial; fm.map?.dispose(); fm.dispose(); nm.face.geometry.dispose(); nm.face = undefined; }
      faceBits.forEach((b) => { b.visible = !img; });
      if (!img) return;
      const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d')!;
      x.beginPath(); x.ellipse(S / 2, S / 2, S / 2 - 2, S / 2 - 2, 0, 0, Math.PI * 2); x.clip();
      const s2 = Math.min(img.width, img.height);
      x.drawImage(img, (img.width - s2) / 2, (img.height - s2) / 2, s2, s2, 0, 0, S, S);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const w = 1.35, h = 1.4; // স্ফিয়ারের সামনের অংশ (−z) জুড়ে ছবি; মাথার মতোই স্কেল
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.306, 32, 24, Math.PI * 1.5 - w / 2, w, Math.PI / 2 - h / 2, h),
        new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      mesh.scale.set(0.9, 1.08, 0.98); mesh.renderOrder = 2; head.add(mesh); nm.face = mesh;
    };
    apply(); if (!photo) applyFace();
    if (photo) {
      /* প্রোফাইল ছবি → নামের ট্যাগ + কার্টুনের মুখ। এক লিংকে না এলে পরের লিংক চেষ্টা (প্রক্সি → সরাসরি → মূল) */
      const im = new Image(); im.crossOrigin = 'anonymous';
      const srcs = [...new Set([glSrc(mediaSrc(photo, API_BASE), API_BASE), mediaSrc(photo, API_BASE), photo])].filter(Boolean) as string[];
      let si = 0;
      const next = () => { if (si < srcs.length) im.src = srcs[si++]; };
      im.onload = () => { apply(im); applyFace(im); };
      im.onerror = next;
      next();
    }
  };

  let riding = false;
  const setRide = (v: boolean) => { riding = v; };

  const update = (phase: number, amt: number, t: number) => {
    if (riding) {
      LL.l.rotation.x = LR.l.rotation.x = 0.95; LL.k.rotation.x = LR.k.rotation.x = -1.1;
      AL.a.rotation.x = AR.a.rotation.x = 1.0; AL.f.rotation.x = AR.f.rotation.x = 0.35;
      AL.a.rotation.z = 0.12; AR.a.rotation.z = -0.12; root.position.y = 0; head.rotation.y = 0; up.rotation.set(0.08, 0, 0);
      return;
    }
    const sw = Math.sin(phase), s2 = sw * 0.7 * amt, c = Math.cos(phase) * amt;
    LL.l.rotation.x = s2; LR.l.rotation.x = -s2;
    LL.k.rotation.x = -Math.max(0, c) * 0.95; LR.k.rotation.x = -Math.max(0, -c) * 0.95;
    AL.a.rotation.x = -s2 * 0.8; AR.a.rotation.x = s2 * 0.8;
    AL.f.rotation.x = 0.15 + Math.max(0, -sw) * 0.7 * amt; AR.f.rotation.x = 0.15 + Math.max(0, sw) * 0.7 * amt;
    AL.a.rotation.z = 0.06 + Math.sin(t * 1.6) * 0.015 * (1 - amt); AR.a.rotation.z = -AL.a.rotation.z;
    up.rotation.y = -s2 * 0.18; up.rotation.x = 0.04 * amt;
    root.position.y = Math.abs(sw) * 0.07 * amt + Math.sin(t * 1.6) * 0.008 * (1 - amt);
    head.rotation.y = Math.sin(t * 0.5 + phase * 0.1) * 0.18 * (1 - amt);
    if (bagG) bagG.rotation.x = -(AR.a.rotation.x + AR.f.rotation.x) * 0.9;
  };
  group.traverse((ob) => { if ((ob as THREE.Mesh).isMesh) ob.castShadow = true; });
  return { group, update, setName, setRide };
}
type Human = ReturnType<typeof buildHuman>;

/* ============================ মোটরসাইকেল ============================ */
function buildMoto() {
  const g = new THREE.Group(), H = Math.PI / 2;
  const body = M(0xdc2626, 0.3, 0.6), dk = M(0x111827, 0.5, 0.3), mt = M(0xcbd5e1, 0.25, 0.9), tire = M(0x0a0a0a, 0.9, 0);
  const lampM = M(0xfff6d0, 0.3, 0, 0xfff0b0, 2.5), tail = M(0xff2222, 0.3, 0, 0xff0000, 1.5);
  const wheel = (z: number) => {
    const w = new THREE.Group(); w.position.set(0, 0.63, z); g.add(w);
    add(w, to(0.5, 0.13), tire, 0, 0, 0, 1, 1, 1, 0, H, 0);
    add(w, cy(0.4, 0.4, 0.1, 18), mt, 0, 0, 0, 1, 1, 1, 0, 0, H);
    add(w, bx(0.06, 0.9, 0.06), dk); add(w, bx(0.06, 0.06, 0.9), dk);
    return w;
  };
  const wf = wheel(-1.25), wr = wheel(1.1);
  add(g, bx(0.4, 0.5, 0.9), mt, 0, 0.8, 0.05);
  add(g, sp(0.4), body, 0, 1.45, -0.3, 0.8, 0.7, 1.5);
  add(g, bx(0.46, 0.16, 0.95), dk, 0, 1.25, 0.35);
  add(g, bx(0.4, 0.08, 0.8), body, 0, 1.0, 1.05, 1, 1, 1, -0.2);
  for (const s of [-1, 1]) add(g, cy(0.035, 0.035, 1.16, 8), mt, s * 0.18, 1.14, -0.975, 1, 1, 1, 0.495);
  add(g, bx(1.0, 0.05, 0.05), dk, 0, 1.7, -0.7);
  add(g, sp(0.15), lampM, 0, 1.55, -0.9);
  add(g, bx(0.25, 0.1, 0.06), tail, 0, 1.05, 1.5);
  add(g, cy(0.07, 0.09, 1.0, 10), mt, 0.3, 0.55, 0.55, 1, 1, 1, H);
  const lamp = new THREE.SpotLight(0xfff2cc, 0, 60, 0.55, 0.5, 1.5);
  lamp.position.set(0, 1.5, -1.1); lamp.target.position.set(0, 0.2, -14); g.add(lamp, lamp.target);
  g.traverse((o) => { o.castShadow = true; });
  return { g, wf, wr, lamp };
}

/* ============================ আকাশ, সূর্য, চাঁদ, তারা ============================ */
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { zenith: { value: new THREE.Vector3() }, horizon: { value: new THREE.Vector3() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Vector3(1, 1, 1) }, night: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vD; uniform vec3 zenith, horizon, sunDir, sunCol; uniform float night;
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        vec3 col = mix(horizon, zenith, pow(clamp(h,0.0,1.0), 0.5));
        col = mix(col, horizon*0.55, clamp(-h*4.0,0.0,1.0));
        float sd = max(dot(d, sunDir), 0.0);
        col += sunCol*(pow(sd,6.0)*0.18 + pow(sd,48.0)*0.55);
        col = mix(col, vec3(1.0,0.98,0.9), smoothstep(0.9988,0.9994,sd));
        float md = max(dot(d,-sunDir),0.0);
        col = mix(col, vec3(0.92,0.95,1.0), smoothstep(0.9993,0.9997,md)*night);
        vec3 p = floor(d*220.0);
        float s = fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453);
        col += vec3(step(0.9985,s))*night*step(0.05,h);
        gl_FragColor = vec4(col,1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const NZ = [0.02, 0.04, 0.11], DZ = [0.14, 0.4, 0.85], SZ = [0.28, 0.2, 0.5];
const NH = [0.07, 0.09, 0.2], DH = [0.7, 0.85, 1], SH = [1, 0.58, 0.32];

/* ============================ বাইরের দুনিয়া: রাস্তা, গাড়ি, রিকশা, গাছ, মেঘ, পাখি ============================ */
function addOutdoors(scene: THREE.Scene) {
  const bcol: Box2[] = [];
  const plane = (w: number, d: number, c: number, y: number, z: number, r = 0.9) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(c, r, 0)); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; scene.add(m);
  };
  const texPlane = (w: number, d: number, map: THREE.Texture, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0 })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; scene.add(m);
  };
  plane(1600, 3600, 0x2b3a2c, -0.03, -1200); texPlane(1600, 6, paverTex(533, 2), 0.01, 28); texPlane(1600, 16, asphaltTex(100, 1), 0.01, 39);
  texPlane(1600, 30, paverTex(533, 10), 0.012, 64); // ফুটপাত/প্লাজা
  plane(1600, 0.25, 0xf1f5f9, 0.025, 32.2); plane(1600, 0.25, 0xf1f5f9, 0.025, 45.8); // রাস্তার দুই ধারের সাদা দাগ
  const dashes = new THREE.InstancedMesh(bx(3, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }), 110);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 110; i++) { m4.setPosition(-330 + i * 6, 0.03, 39); dashes.setMatrixAt(i, m4); }
  scene.add(dashes);

  // গাছ
  const leafMs = [M(0x1f8a4c, 0.9, 0), M(0x2f9e44, 0.9, 0), M(0x15803d, 0.9, 0)], ico = G('ico', () => new THREE.IcosahedronGeometry(1.6, 1));
  for (let x = -210, k = 0; x <= 210; x += 14, k++) for (const z of [31.6, 46.6]) {
    const t = new THREE.Group(); t.position.set(x + (z > 40 ? 5 : 0), 0, z);
    add(t, cy(0.25, 0.35, 3, 8), M(0x5b3a1e, 0.9, 0), 0, 1.5, 0); add(t, ico, leafMs[k % 3], 0, 4, 0); add(t, ico, leafMs[(k + 1) % 3], 0.6, 5.2, 0.2, 0.7, 0.7, 0.7);
    t.scale.setScalar(0.9 + (k % 4) * 0.12); scene.add(t);
  }

  // গাড়ি, বাস, সিএনজি ও মোটরসাইকেল (প্রতি লেনে একই গতি, তাই একে অপরের ভেতর ঢোকে না)
  const wheelM = M(0x0a0a0a, 0.8, 0), lightM = M(0xfff6d0, 0.3, 0, 0xfff0b0, 2), tailM = M(0xff2222, 0.3, 0, 0xff0000, 1.5);
  const hubM = M(0xcbd5e1, 0.3, 0.9), glassD = M(0x0b1626, 0.08, 0.7), chromeM = M(0x9ca3af, 0.3, 0.9), darkM = M(0x111827, 0.5, 0.3);
  const cars: { g: THREE.Group; dir: number; sp: number }[] = [];
  const wheel = (g: THREE.Group, x: number, z: number, r = 0.4, w = 0.3) => {
    add(g, cy(r, r, w, 16), wheelM, x, r, z, 1, 1, 1, Math.PI / 2); add(g, cy(r * 0.55, r * 0.55, w + 0.03, 10), hubM, x, r, z, 1, 1, 1, Math.PI / 2);
  };
  const sedan = (color: number) => {
    const g = new THREE.Group(), body = M(color, 0.25, 0.65);
    add(g, bx(4.4, 0.7, 1.9), body, 0, 0.75, 0); add(g, bx(2.3, 0.62, 1.74), body, -0.25, 1.38, 0);
    add(g, bx(2.05, 0.46, 1.78), glassD, -0.25, 1.4, 0); add(g, bx(2.2, 0.06, 1.7), body, -0.25, 1.73, 0);
    add(g, bx(0.2, 0.18, 1.94), chromeM, 2.2, 0.55, 0); add(g, bx(0.2, 0.18, 1.94), chromeM, -2.2, 0.55, 0);
    for (const lz of [-0.62, 0.62]) { add(g, bx(0.1, 0.2, 0.38), lightM, 2.2, 0.9, lz); add(g, bx(0.1, 0.2, 0.38), tailM, -2.2, 0.9, lz); }
    for (const wx of [-1.4, 1.4]) for (const wz of [-0.95, 0.95]) wheel(g, wx, wz);
    return g;
  };
  const bus = (color: number) => {
    const g = new THREE.Group(), body = M(color, 0.4, 0.3);
    add(g, bx(9.6, 2.9, 2.5), body, 0, 2.05, 0); add(g, bx(9.2, 0.95, 2.54), glassD, -0.1, 2.6, 0);
    add(g, bx(0.12, 1.3, 2.2), glassD, 4.82, 2.4, 0); add(g, bx(9.62, 0.22, 2.52), M(0xf8fafc, 0.5, 0), 0, 1.45, 0);
    add(g, bx(0.25, 0.3, 2.5), chromeM, 4.8, 0.75, 0);
    for (const lz of [-0.9, 0.9]) { add(g, bx(0.1, 0.25, 0.4), lightM, 4.82, 1.0, lz); add(g, bx(0.1, 0.25, 0.4), tailM, -4.82, 1.0, lz); }
    for (const wx of [-3, 2.9]) for (const wz of [-1.15, 1.15]) wheel(g, wx, wz, 0.55, 0.35);
    return g;
  };
  const cng = () => {
    const g = new THREE.Group(), body = M(0x16a34a, 0.5, 0.2);
    add(g, bx(2.2, 0.9, 1.3), body, -0.2, 0.85, 0); add(g, bx(1.4, 0.8, 1.2), M(0x14532d, 0.6, 0.1), -0.45, 1.65, 0);
    add(g, bx(1.5, 0.06, 1.3), darkM, -0.45, 2.1, 0); add(g, bx(0.05, 0.6, 1.1), glassD, 0.27, 1.65, 0);
    add(g, bx(0.1, 0.18, 0.3), lightM, 0.92, 1.0, 0); add(g, bx(0.1, 0.18, 0.9), tailM, -1.3, 1.0, 0);
    wheel(g, 0.8, 0, 0.32, 0.22); wheel(g, -0.9, -0.62, 0.32, 0.22); wheel(g, -0.9, 0.62, 0.32, 0.22);
    return g;
  };
  const bike = (shirtC: number) => {
    const g = new THREE.Group();
    for (const wx of [-0.75, 0.75]) add(g, to(0.36, 0.07), wheelM, wx, 0.43, 0);
    add(g, bx(1.2, 0.12, 0.12), darkM, 0, 0.55, 0); add(g, sp(0.24), M(0xdc2626, 0.3, 0.6), 0.2, 0.85, 0, 1.3, 0.8, 0.9);
    add(g, bx(0.6, 0.1, 0.3), darkM, -0.3, 0.85, 0); add(g, bx(0.05, 0.05, 0.7), darkM, 0.62, 1.12, 0); add(g, bx(0.05, 0.6, 0.05), chromeM, 0.68, 0.75, 0, 1, 1, 1, 0, 0, -0.35);
    add(g, sp(0.1), lightM, 0.88, 0.98, 0); add(g, bx(0.08, 0.08, 0.18), tailM, -0.68, 0.9, 0);
    const d = buildHuman({ shirt: shirtC, pants: 0x1e293b, style: 'short', glasses: shirtC % 2 === 0 });
    d.setRide(true); d.update(0, 0, 0); d.group.scale.setScalar(0.46); d.group.rotation.y = -Math.PI / 2; d.group.position.set(-0.2, 0.08, 0); g.add(d.group);
    return g;
  };
  const put = (g: THREE.Group, dir: number, x: number, z: number, sp2: number) => {
    g.position.set(x, 0, z); g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g); g.traverse((ob) => { ob.castShadow = true; }); cars.push({ g, dir, sp: sp2 });
  };
  const CC = [0xdc2626, 0x2563eb, 0xf8fafc, 0xfacc15, 0x16a34a, 0x7c3aed, 0x0f172a, 0xf97316];
  const BC = [0xf59e0b, 0x2563eb, 0xdc2626, 0x16a34a];
  ([['s', -130], ['b', -72], ['s', -12], ['s', 48], ['b', 108]] as const).forEach(([k, x], i) => put(k === 'b' ? bus(BC[i % 4]) : sedan(CC[i % 8]), 1, x, 36.3, 11));
  ([['s', 130], ['s', 72], ['b', 12], ['s', -48], ['s', -108]] as const).forEach(([k, x], i) => put(k === 'b' ? bus(BC[(i + 1) % 4]) : sedan(CC[(i + 3) % 8]), -1, x, 41.7, 12));
  [-100, -20, 60, 130].forEach((x, i) => put(bike(CC[(i * 3) % 8]), 1, x, 34.6, 7));
  [100, 20, -60, -130].forEach((x, i) => put(bike(CC[(i * 3 + 1) % 8]), -1, x, 43.9, 7));
  [-73, 21, 115].forEach((x) => put(cng(), 1, x, 33, 3.6));
  [-26, 68].forEach((x) => put(cng(), -1, x, 45.3, 3.6));

  // মেঘ
  const cloudTex = canvasTex(128, 64, (x) => {
    for (let i = 0; i < 9; i++) { const cx = 20 + Math.random() * 88, cyy = 28 + Math.random() * 12, r = 14 + Math.random() * 12, gr = x.createRadialGradient(cx, cyy, 0, cx, cyy, r); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cyy, r, 0, 7); x.fill(); }
  });
  const clouds = Array.from({ length: 16 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(90 + (i % 4) * 25, 36 + (i % 3) * 8, 1); s.position.set(-250 + i * 34, 85 + (i % 5) * 14, -150 + ((i * 53) % 260)); scene.add(s); return s;
  });

  // পাখি
  const wingG = G('wing', () => new THREE.PlaneGeometry(1.2, 0.4)), birdM = new THREE.MeshBasicMaterial({ color: 0x141414, side: THREE.DoubleSide });
  const birds = Array.from({ length: 14 }, (_, i) => {
    const g = new THREE.Group(), L = new THREE.Group(), R = new THREE.Group();
    const wl = new THREE.Mesh(wingG, birdM), wr = new THREE.Mesh(wingG, birdM);
    wl.rotation.x = wr.rotation.x = -Math.PI / 2; wl.position.x = -0.6; wr.position.x = 0.6; L.add(wl); R.add(wr);
    const b = new THREE.Mesh(sp(0.2, 8, 6), birdM); b.scale.set(0.8, 0.8, 1.6);
    g.add(L, R, b); scene.add(g);
    return { g, L, R, off: i * 0.9, rad: 45 + (i % 5) * 14, h: 30 + (i % 4) * 7, sp: 0.12 + (i % 3) * 0.03 };
  });

  // ট্রাফিক সিগন্যাল (জেব্রা ক্রসিংয়ের পাশে)
  const poleM = M(0x2b3550, 0.5, 0.6), housM = M(0x111827, 0.5, 0.3), redL = M(0xef4444, 0.3, 0, 0xff0000, 2), offL = M(0x2a2a2a, 0.6, 0);
  for (const cx of [-60, 0, 60]) for (const [zz, s] of [[30.3, 1], [47.7, -1]] as const) {
    const t = new THREE.Group(); t.position.set(cx + 6 * s, 0, zz); scene.add(t);
    add(t, cy(0.1, 0.1, 4.2, 8), poleM, 0, 2.1, 0); add(t, bx(0.5, 1.4, 0.4), housM, 0, 4.6, 0);
    add(t, sp(0.14), redL, 0, 4.95, 0.22 * s); add(t, sp(0.14), offL, 0, 4.6, 0.22 * s); add(t, sp(0.14), offL, 0, 4.25, 0.22 * s);
  }

  // রিকশা (চালকসহ, ধীরে চলে)
  const dome = G('dome', () => new THREE.SphereGeometry(0.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), rickWheels: THREE.Object3D[] = [];
  [0xf59e0b, 0x16a34a, 0xdc2626, 0x2563eb, 0xec4899, 0x7c3aed].forEach((color, i) => {
    const dir = i % 2 ? -1 : 1, g = new THREE.Group(), body = M(color, 0.5, 0.2), steel = M(0x94a3b8, 0.3, 0.8);
    for (const [wx, wz] of [[1.3, 0], [-0.7, 0.55], [-0.7, -0.55]] as const) {
      const w = new THREE.Group(); w.position.set(wx, 0.42, wz); g.add(w);
      add(w, to(0.38, 0.04), wheelM, 0, 0, 0); add(w, bx(0.76, 0.05, 0.02), steel); add(w, bx(0.05, 0.76, 0.02), steel); rickWheels.push(w);
    }
    add(g, bx(1.7, 0.1, 1.0), body, -0.3, 0.55, 0); add(g, bx(0.7, 0.3, 0.9), M(0x7f1d1d, 0.8, 0), -0.55, 0.78, 0);
    add(g, dome, body, -0.55, 1.0, 0, 1.1, 1, 0.85); add(g, bx(0.06, 0.8, 0.06), steel, 1.1, 0.8, 0, 1, 1, 1, 0, 0, 0.25);
    add(g, bx(0.05, 0.05, 0.7), steel, 1.0, 1.2, 0); add(g, bx(0.3, 0.08, 0.25), housM, 0.45, 0.85, 0);
    const d = buildHuman({ shirt: [0x16a34a, 0xf8fafc, 0x2563eb][i % 3], pants: 0x334155, skin: [0xb87555, 0x8d5a3b, 0xc98262][i % 3], style: 'cap' });
    d.setRide(true); d.update(0, 0, 0); d.group.scale.setScalar(0.5); d.group.rotation.y = -Math.PI / 2; d.group.position.set(0.45, 0, 0); g.add(d.group);
    g.position.set(-120 + i * 47, 0, dir > 0 ? 33 : 45.3); g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g);
    cars.push({ g, dir, sp: 3.6 });
  });

  // বাস স্টপ (শেড, বেঞ্চ, সাইন)
  for (const bxp of [-52, 52]) {
    const b = new THREE.Group(); b.position.set(bxp, 0, 50.6); scene.add(b);
    add(b, bx(5, 0.15, 2.2), M(0x1d4ed8, 0.5, 0.3), 0, 3, 0);
    for (const px of [-2.3, 2.3]) add(b, cy(0.06, 0.06, 3, 8), poleM, px, 1.5, 1);
    add(b, bx(3.4, 0.12, 0.6), M(0x6b4a2e, 0.6, 0.05), 0, 0.6, 0.6); add(b, bx(3.4, 0.5, 0.08), M(0x6b4a2e, 0.6, 0.05), 0, 0.95, 0.95);
    add(b, bx(4.6, 2, 0.05), M(0x9edfff, 0.1, 0.3), 0, 1.6, 1.05);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshBasicMaterial({ map: signTexture('BUS STOP', 'CITY LINE', 0x2563eb) }));
    sg.position.set(3.4, 3.4, 0); sg.rotation.y = Math.PI; b.add(sg); add(b, cy(0.05, 0.05, 3.4, 8), poleM, 3.4, 1.7, 0.05);
  }

  const update = (t: number, dt: number, dayF: number, cloudRGB: number[]) => {
    rickWheels.forEach((w) => { w.rotation.z -= dt * 3.5; });
    cars.forEach((c) => { c.g.position.x += c.dir * c.sp * dt; if (c.g.position.x > 150) c.g.position.x = -150; if (c.g.position.x < -150) c.g.position.x = 150; });
    birds.forEach((b) => {
      const a = t * b.sp + b.off;
      b.g.position.set(Math.cos(a) * b.rad, b.h + Math.sin(t + b.off) * 2, 20 + Math.sin(a) * b.rad * 0.6); b.g.rotation.y = -a;
      const f = Math.sin(t * 9 + b.off) * 0.7; b.L.rotation.z = f; b.R.rotation.z = -f; b.g.visible = dayF > 0.15;
    });
    clouds.forEach((c, i) => {
      c.position.x += dt * (1.5 + (i % 3) * 0.6); if (c.position.x > 280) c.position.x = -280;
      const m = c.material as THREE.SpriteMaterial; m.color.setRGB(cloudRGB[0], cloudRGB[1], cloudRGB[2], THREE.SRGBColorSpace); m.opacity = 0.35 + 0.55 * dayF;
    });
  };
  return { update, col: bcol };
}

/* ============================ শহর + বাজার ============================ */
function addCity(scene: THREE.Scene) {
  const col: Box2[] = [], rr = rng(7), dummy = new THREE.Object3D(), tc = new THREE.Color();

  /* ভবনের মুখ: জানালা + রাতে জ্বলা আলো */
  const facades = ['#8c7b6b', '#9aa5b5', '#b08968', '#6f7f95', '#c2b8a3', '#7d8a7a'].map((c, s) => {
    const r = rng(s * 91 + 5), lit = Array.from({ length: 128 }, () => r() < 0.4);
    const map = canvasTex(128, 256, (x) => {
      x.fillStyle = c; x.fillRect(0, 0, 128, 256);
      lit.forEach((_, i) => { x.fillStyle = '#2b3d58'; x.fillRect((i % 8) * 16 + 3, Math.floor(i / 8) * 16 + 4, 10, 9); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect((i % 8) * 16 + 3, Math.floor(i / 8) * 16 + 4, 10, 3); });
    });
    const em = canvasTex(128, 256, (x) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#ffd27a';
      lit.forEach((on, i) => { if (on) x.fillRect((i % 8) * 16 + 3, Math.floor(i / 8) * 16 + 4, 10, 9); });
    });
    [map, em].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.keep = true; });
    return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75 });
  });
  const shopGlow = new THREE.MeshStandardMaterial({ color: 0x1b2a40, emissive: 0xffe2a8, emissiveIntensity: 0.3, roughness: 0.2 });

  const tower = (x: number, z: number, w: number, h: number, d: number, fi: number) => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 16, (uv.getY(i) * h) / 48);
    const m = new THREE.Mesh(g, facades[fi % 6]); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    add(scene, bx(w * 0.35, 3, d * 0.35), M(0x59606b, 0.8, 0.1), x, h + 1.5, z);
    if (fi % 2) add(scene, cy(1.4, 1.4, 3, 10), M(0x6b4a2e, 0.9, 0), x + w * 0.25, h + 1.5, z - d * 0.2);
    col.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  };

  /* সামনের সারি: নিচে দোকান (সাইনবোর্ড, শামিয়ানা, আলোকিত কাচ) */
  const NAMES = ['BAZAAR-99', 'CAFE', 'PHARMACY', 'FASHION', 'BOOKS', 'MOBILE', 'BAKERY', 'ELECTRO', 'GROCERY', 'TAILOR'];
  const AWN = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xec4899];
  for (let i = -9; i <= 9; i++) {
    const x = i * 17, w = 15, d = 14, fi = i + 9, fz = 92 - d / 2 - 0.06;
    tower(x, 92, w, 22 + rr() * 20, d, fi);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(w - 3, 3), shopGlow); win.position.set(x, 1.9, fz - 0.01); win.rotation.y = Math.PI; scene.add(win);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), new THREE.MeshBasicMaterial({ map: signTexture(NAMES[fi % 10], 'OPEN 24H', AWN[fi % 6]) }));
    sign.position.set(x, 5.2, fz - 0.03); sign.rotation.y = Math.PI; scene.add(sign);
    add(scene, bx(w - 2, 0.15, 2.2), M(AWN[fi % 6], 0.7, 0), x, 3.7, fz - 1.0, 1, 1, 1, -0.2).castShadow = true;
  }
  for (let x = -260, k = 0; x <= 260; x += 26, k++) tower(x + rr() * 3, 125, 18 + rr() * 6, 40 + rr() * 60, 16, k);
  for (let x = -420, k = 0; x <= 420; x += 34, k++) tower(x, 200 + rr() * 40, 24, 70 + rr() * 110, 22, k + 2);

  /* রাস্তা: জেব্রা ক্রসিং, কার্ব */
  const zeb = new THREE.InstancedMesh(bx(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }), 27);
  let zi = 0;
  for (const cx of [-60, 0, 60]) for (let k = 0; k < 9; k++) { dummy.position.set(cx - 4 + k, 0.035, 39); dummy.scale.set(0.55, 0.02, 15); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); zeb.setMatrixAt(zi++, dummy.matrix); }
  scene.add(zeb);
  for (const z of [30.85, 47.15]) add(scene, bx(1600, 0.18, 0.3), M(0x9ca3af, 0.8, 0), 0, 0.09, z).receiveShadow = true;

  /* রাস্তার বাতি (রাতে জ্বলে) */
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c2, emissive: 0xffd98a, emissiveIntensity: 0 });
  const lp: [number, number][] = [];
  for (let x = -150; x <= 150; x += 15) lp.push([x, 50.5], [x, 78]);
  const poles = new THREE.InstancedMesh(bx(0.18, 5.5, 0.18), M(0x2b3550, 0.5, 0.6), lp.length), heads = new THREE.InstancedMesh(sp(0.4), lampMat, lp.length);
  lp.forEach(([x, z], i) => {
    dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 2.75, z); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 5.6, z); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
  });
  scene.add(poles, heads);

  /* বাজার: ৪৮টি স্টল (টেবিল, ডোরাকাটা শামিয়ানা, ক্রেট, ফল/সবজি) */
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; scene.add(m); let i = 0;
    return (x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, c?: number) => {
      dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, 0, 0); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); if (c !== undefined) m.setColorAt(i, tc.setHex(c)); i++;
    };
  };
  const stripe = canvasTex(64, 16, (x) => { for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? '#ffffff' : '#d1d5db'; x.fillRect(j * 8, 0, 8, 16); } });
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping;
  const NS = 48;
  const putPost = inst(cy(0.05, 0.05, 2.6, 6), M(0x2b3550, 0.5, 0.6), NS * 4), putTab = inst(bx(1, 1, 1), M(0x7a5230, 0.7, 0.05), NS);
  const putCan = inst(bx(1, 1, 1), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }), NS);
  const putCrate = inst(bx(1, 1, 1), M(0xb08968, 0.8, 0), NS * 3), putFruit = inst(sp(0.15, 8, 6), M(0xffffff, 0.6, 0), NS * 12);
  const PROD = [0xef4444, 0xf59e0b, 0x84cc16, 0x16a34a, 0xfacc15, 0xa855f7, 0xf97316], CAN = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xec4899, 0x0ea5e9];
  let si = 0;
  for (const z of [58, 70]) for (const sg of [-1, 1]) for (let k = 0; k < 12; k++, si++) {
    const x = sg * (14 + k * 8.5);
    putTab(x, 0.45, z, 4, 0.9, 1.6); putCan(x, 3.0, z, 4.8, 0.12, 2.6, z === 58 ? 0.15 : -0.15, CAN[si % 7]);
    for (const dx of [-2.2, 2.2]) for (const dz of [-1.1, 1.1]) putPost(x + dx, 1.3, z + dz, 1, 1, 1);
    for (let j = 0; j < 3; j++) {
      putCrate(x - 1.2 + j * 1.2, 1.1, z, 0.9, 0.4, 0.7);
      for (let f = 0; f < 4; f++) putFruit(x - 1.2 + j * 1.2 + (f % 2 - 0.5) * 0.4, 1.4, z + (f < 2 ? -0.15 : 0.15), 1, 1, 1, 0, PROD[(si + j + f) % 7]);
    }
    col.push({ minX: x - 2.4, maxX: x + 2.4, minZ: z - 1.1, maxZ: z + 1.1 });
  }

  /* ফোয়ারা */
  const stoneM = M(0x9aa1ad, 0.7, 0.1), wm = new THREE.MeshStandardMaterial({ color: 0x2a8fd0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, emissive: 0x0b3a66, emissiveIntensity: 0.3 });
  add(scene, cy(3.8, 4, 0.7, 28), stoneM, 0, 0.35, 64).receiveShadow = true; add(scene, cy(3.4, 3.4, 0.1, 28), wm, 0, 0.72, 64);
  add(scene, cy(0.35, 0.5, 2.4, 12), stoneM, 0, 1.6, 64); add(scene, sp(0.9, 14, 10), wm, 0, 2.9, 64, 1, 0.5, 1);
  col.push({ minX: -4.3, maxX: 4.3, minZ: 59.7, maxZ: 68.3 });

  /* বাজার ও ফুটপাতের মানুষ (১৮ জন, বিভিন্ন লেনে) */
  const SK = [0xc98262, 0xe0ac8a, 0x8d5a3b, 0xb87555, 0xa66a47, 0xd9a07c];
  const crowd = Array.from({ length: 26 }, (_, i) => {
    const kid = i % 9 === 4, fem = i % 2 === 0, panj = !fem && !kid && i % 5 === 1, hij = fem && !kid && i % 6 === 2;
    const h = buildHuman({
      shirt: CAN[i % 7], female: fem, outfit: fem && i % 6 === 0 ? 'dress' : panj ? 'panjabi' : 'casual',
      style: hij ? 'hijab' : fem ? (['long', 'bun', 'short'] as const)[i % 3] : panj ? 'topi' : (['short', 'cap', 'bald', 'short'] as const)[i % 4],
      skin: SK[i % 6], pants: [0x1e293b, 0x334155, 0x7c2d12, 0x1e3a8a][i % 4], glasses: i % 6 === 0,
      beard: !fem && !kid && i % 4 === 3, bag: i % 3 === 0 ? PAL[(i * 5) % PAL.length] : undefined, hair: hij ? PAL[(i * 3) % PAL.length] : undefined,
    });
    h.group.scale.setScalar(kid ? 0.66 : 0.94 + (i % 4) * 0.035);
    scene.add(h.group); const side = i % 2 ? 1 : -1;
    return { h, i, side, x: side * (16 + ((i * 7) % 90)), z: [53.8, 55.4, 63.2, 64.8, 74, 77][i % 6], dir: i % 3 ? 1 : -1, sp: (kid ? 1.6 : 1.2) + (i % 4) * 0.3, ph: i, amt: 1, wait: 0, til: 4 + (i % 7) * 2 };
  });

  const update = (t: number, dt: number, dayF: number) => {
    const n = 1 - dayF;
    facades.forEach((m) => { m.emissiveIntensity = n * 1.0; });
    lampMat.emissiveIntensity = n * 3; shopGlow.emissiveIntensity = 0.25 + n * 1.2;
    crowd.forEach((w) => {
      if (w.wait > 0) {
        w.wait -= dt; w.amt += (0 - w.amt) * Math.min(1, dt * 6);
        w.h.group.rotation.y = w.z < 60 ? Math.PI : w.z > 72 ? 0 : (w.i % 2 ? Math.PI : 0);
        w.h.update(w.ph, w.amt, t); return;
      }
      w.amt += (1 - w.amt) * Math.min(1, dt * 6);
      w.x += w.dir * w.sp * dt; w.ph += dt * w.sp * 3.2;
      w.til -= dt; if (w.til < 0) { w.wait = 2 + Math.random() * 4; w.til = 6 + Math.random() * 10; }
      const a = Math.abs(w.x);
      if (a > 112 || a < 12) { w.dir = -w.dir; w.x = w.side * Math.min(112, Math.max(12, a)); }
      w.h.group.position.set(w.x, 0, w.z); w.h.group.rotation.y = w.dir > 0 ? -Math.PI / 2 : Math.PI / 2; w.h.update(w.ph, w.amt, t);
    });
  };
  return { update, col };
}

/* ============================ রাস্তার খুঁটিনাটি: বিদ্যুতের খুঁটি-তার, বেঞ্চ, ডাস্টবিন, এসি, ম্যানহোল, পথচারী ============================ */
function addStreetDetail(scene: THREE.Scene) {
  const r = rng(99), dummy = new THREE.Object3D();
  const concrete = M(0x9ca3af, 0.9, 0), arm = M(0x4b3a2a, 0.9, 0), ins = M(0xe5e7eb, 0.3, 0.2), box = M(0x374151, 0.6, 0.3);
  const wire = new THREE.LineBasicMaterial({ color: 0x0b0f14 });

  /* বিদ্যুতের খুঁটি ও ঝুলন্ত তার */
  const px = Array.from({ length: 8 }, (_, i) => -133 + i * 38), PZ = 30.4, AY = 8.6;
  px.forEach((x) => {
    add(scene, cy(0.16, 0.24, 9.6, 8), concrete, x, 4.8, PZ).castShadow = true;
    add(scene, bx(0.14, 0.14, 2.6), arm, x, AY, PZ);
    for (const dz of [-1.0, 0, 1.0]) add(scene, cy(0.05, 0.05, 0.22, 6), ins, x, AY + 0.15, PZ + dz);
    add(scene, bx(0.5, 0.9, 0.4), box, x + 0.3, 6.2, PZ - 0.35);
  });
  px.slice(0, -1).forEach((x, i) => {
    for (const [dz, sag] of [[-1.0, 0.8], [0, 0.9], [1.0, 0.8], [0.4, 1.4]] as const) {
      const pts: THREE.Vector3[] = [], x2 = px[i + 1];
      for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector3(x + (x2 - x) * t, AY + 0.28 - sag * 4 * t * (1 - t) - (dz === 0.4 ? 1.2 : 0), PZ + dz)); }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
    }
  });

  /* রাস্তার ড্রেন-গ্রেট ও ম্যানহোল */
  const grate = new THREE.InstancedMesh(bx(1.2, 0.02, 0.35), M(0x111318, 0.8, 0.4), 28);
  for (let i = 0; i < 14; i++) for (let k = 0; k < 2; k++) { dummy.position.set(-130 + i * 20 + k * 10, 0.045, k ? 46.6 : 31.4); dummy.updateMatrix(); grate.setMatrixAt(i * 2 + k, dummy.matrix); }
  scene.add(grate);
  const mh = new THREE.InstancedMesh(cy(0.5, 0.5, 0.02, 16), M(0x3b3f47, 0.7, 0.5), 10);
  for (let i = 0; i < 10; i++) { dummy.position.set(-120 + i * 27 + r() * 6, 0.04, i % 2 ? 36.3 : 41.7); dummy.updateMatrix(); mh.setMatrixAt(i, dummy.matrix); }
  scene.add(mh);

  /* বেঞ্চ ও ডাস্টবিন */
  const woodM = M(0x7a5230, 0.7, 0.05), steel = M(0x374151, 0.5, 0.7), bin = M(0x15803d, 0.6, 0.2);
  for (const bxp of [-22.5, 22.5, -67.5, 67.5, -112.5, 112.5]) {
    const b = new THREE.Group(); b.position.set(bxp, 0, 51.4); scene.add(b);
    add(b, bx(1.8, 0.08, 0.5), woodM, 0, 0.5, 0); add(b, bx(1.8, 0.5, 0.06), woodM, 0, 0.85, 0.22);
    for (const lx of [-0.8, 0.8]) add(b, bx(0.06, 0.5, 0.45), steel, lx, 0.25, 0);
    b.traverse((ob) => { ob.castShadow = true; });
  }
  for (const bxp of [-37.5, 37.5, -82.5, 82.5]) {
    add(scene, cy(0.3, 0.26, 0.9, 12), bin, bxp, 0.45, 51.2).castShadow = true; add(scene, cy(0.32, 0.32, 0.06, 12), steel, bxp, 0.93, 51.2);
  }

  /* সামনের সারির ভবনের গায়ে এসি */
  const acs: [number, number][] = [];
  for (let i = -9; i <= 9; i++) for (let k = 0; k < 5; k++) acs.push([i * 17 + (r() - 0.5) * 10, 8 + Math.floor(r() * 5) * 3.2]);
  const ac = new THREE.InstancedMesh(bx(0.95, 0.6, 0.5), M(0xe5e7eb, 0.5, 0.1), acs.length);
  acs.forEach(([x, y], i) => { dummy.position.set(x, y, 84.75); dummy.updateMatrix(); ac.setMatrixAt(i, dummy.matrix); });
  scene.add(ac);

  /* ফুটপাতের পথচারী */
  const SK = [0xc98262, 0xe0ac8a, 0x8d5a3b, 0xb87555];
  const folks = Array.from({ length: 12 }, (_, i) => {
    const fem = i % 2 === 0, panj = !fem && i % 5 === 1;
    const h = buildHuman({
      shirt: PAL[(i * 5) % PAL.length], female: fem, outfit: fem && i % 4 === 0 ? 'dress' : panj ? 'panjabi' : 'casual',
      style: fem ? (i % 6 === 2 ? 'hijab' : (['long', 'bun', 'short'] as const)[i % 3]) : panj ? 'topi' : (['short', 'cap', 'bald'] as const)[i % 3],
      skin: SK[i % 4], pants: [0x1e293b, 0x334155, 0x7c2d12, 0x1e3a8a][i % 4], glasses: i % 6 === 0, beard: !fem && i % 4 === 3,
      bag: i % 3 === 0 ? PAL[(i * 7) % PAL.length] : undefined, hair: fem && i % 6 === 2 ? PAL[(i * 3) % PAL.length] : undefined,
    });
    h.group.scale.setScalar(0.95 + (i % 4) * 0.035); scene.add(h.group);
    return { h, x: -120 + i * 21, z: [26.4, 28.6, 48.4, 26.4][i % 4], dir: i % 2 ? 1 : -1, sp: 1.1 + (i % 4) * 0.25, ph: i, amt: 1, wait: 0, til: 3 + i };
  });
  const update = (t: number, dt: number) => {
    folks.forEach((w) => {
      if (w.wait > 0) { w.wait -= dt; w.amt += (0 - w.amt) * Math.min(1, dt * 6); w.h.update(w.ph, w.amt, t); return; }
      w.amt += (1 - w.amt) * Math.min(1, dt * 6);
      w.x += w.dir * w.sp * dt; w.ph += dt * w.sp * 3.2;
      w.til -= dt; if (w.til < 0) { w.wait = 2 + Math.random() * 3; w.til = 8 + Math.random() * 12; }
      if (Math.abs(w.x) > 135) w.dir = -w.dir;
      w.h.group.position.set(w.x, 0, w.z); w.h.group.rotation.y = w.dir > 0 ? -Math.PI / 2 : Math.PI / 2; w.h.update(w.ph, w.amt, t);
    });
  };
  return { update };
}

/* ============================ ভয়েস চ্যাট (কাছাকাছি মানুষ) ============================
   WebRTC অডিও, সিগন্যালিং = POST /api/mall/signal (+ sync-এর উত্তরে আসে)। ১৬ মিটারের মধ্যে ভয়েস-অন মানুষদের সাথে সংযোগ,
   দূরে গেলে আওয়াজ কমে, ২৪ মিটার ছাড়ালে সংযোগ কাটে। একসাথে সর্বোচ্চ ৫ জন। দুজনের মধ্যে ছোট আইডির জন প্রথমে কল শুরু করে (glare এড়াতে)। */
type Sig = { id: number; from: string; kind: 'offer' | 'answer' | 'ice'; data: any };
type VConn = { gn?: GainNode; src?: MediaStreamAudioSourceNode; pc: RTCPeerConnection; audio: HTMLAudioElement; pend: RTCIceCandidateInit[]; out: RTCIceCandidateInit[]; fl: ReturnType<typeof setTimeout> | null; remote: boolean; born: number };
const VOICE_NEAR = 45, VOICE_FAR = 65, VOICE_MAX = 6;
function createVoice(sendSig: (to: string, kind: string, data: unknown) => unknown) {
  let stream: MediaStream | null = null, on = false, muted = false;
  const BOOST = 4; // আওয়াজ সর্বোচ্চ ৪ গুণ পর্যন্ত বাড়ানো যায় (ব্রাউজারের সাধারণ ভলিউম ১ গুণেই আটকে থাকে)
  let level = 0.8; // ভয়েসের মাস্টার আওয়াজ (০.০৫–১) — স্লাইডার থেকে বদলায়; ডিফল্ট জোরে
  try { const v = parseFloat(localStorage.getItem('mall-voice-level2') ?? ''); if (v >= 0.05 && v <= 1) level = v; } catch { /* ignore */ }
  let actx: AudioContext | null = null, comp: DynamicsCompressorNode | null = null;
  const audioCtx = () => {
    if (!actx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      try { actx = new C(); comp = actx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2; comp.connect(actx.destination); } catch { actx = null; return null; }
    }
    if (actx.state === 'suspended') void actx.resume().catch(() => {});
    return actx;
  };
  const setGain = (c: VConn, v: number) => { // v = ০..১ (দূরত্ব/লেভেল মিলিয়ে)
    if (c.gn && actx) c.gn.gain.setTargetAtTime(v * BOOST, actx.currentTime, 0.08);
    else c.audio.volume = Math.max(0, Math.min(1, v));
  };
  let ice: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }, // ফ্রি ব্যাকআপ TURN (নিজের TURN সার্ভার দিলে সেটাই চলবে)
  ];
  const conns = new Map<string, VConn>(), retry = new Map<string, number>(), early = new Map<string, RTCIceCandidateInit[]>();
  let chain: Promise<void> = Promise.resolve();

  const drop = (id: string, backoff = false) => {
    const c = conns.get(id); if (!c) return;
    if (c.fl) clearTimeout(c.fl);
    try { c.pc.close(); } catch { /* ignore */ }
    try { c.src?.disconnect(); c.gn?.disconnect(); } catch { /* ignore */ }
    c.audio.srcObject = null; c.audio.remove(); conns.delete(id);
    if (backoff) retry.set(id, performance.now() + 1500);
  };
  const make = (id: string): VConn => {
    drop(id);
    const pc = new RTCPeerConnection({ iceServers: ice });
    const audio = document.createElement('audio'); audio.autoplay = true; (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true; audio.style.display = 'none'; audio.volume = 1; document.body.appendChild(audio);
    const c: VConn = { pc, audio, pend: [], out: [], fl: null, remote: false, born: performance.now() };
    stream?.getTracks().forEach((t) => pc.addTrack(t, stream!));
    pc.onicecandidate = (e) => {
      if (!e.candidate) return; c.out.push(e.candidate.toJSON());
      if (!c.fl) c.fl = setTimeout(() => { c.fl = null; const b = c.out.splice(0); if (b.length) sendSig(id, 'ice', b); }, 200);
    };
    const tryPlay = () => { audio.play().catch(() => { const un = () => { void audio.play().catch(() => {}); }; window.addEventListener('pointerdown', un, { once: true }); window.addEventListener('keydown', un, { once: true }); }); };
    pc.ontrack = (e) => {
      const ms = e.streams[0] ?? new MediaStream([e.track]);
      audio.srcObject = ms;
      const x = audioCtx();
      if (x && comp) { // Web Audio দিয়ে বাজাই (গেইন বুস্টসহ); <audio> মিউট থাকে যাতে দুবার না বাজে
        try { c.src?.disconnect(); c.gn?.disconnect(); c.src = x.createMediaStreamSource(ms); c.gn = x.createGain(); c.gn.gain.value = level * BOOST * 0.5; c.src.connect(c.gn); c.gn.connect(comp); audio.muted = true; } catch { c.gn = undefined; audio.muted = false; }
      }
      tryPlay();
    };
    pc.onconnectionstatechange = () => {
      if (conns.get(id) !== c) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') drop(id, true);
      else if (pc.connectionState === 'disconnected') setTimeout(() => { if (conns.get(id) === c && pc.connectionState !== 'connected') drop(id, true); }, 5000);
    };
    conns.set(id, c); return c;
  };
  const addIce = async (c: VConn, list: RTCIceCandidateInit[]) => { for (const x of list) await c.pc.addIceCandidate(x).catch(() => {}); };
  const connect = async (id: string) => {
    const c = make(id);
    try { const o = await c.pc.createOffer({ offerToReceiveAudio: true }); await c.pc.setLocalDescription(o); sendSig(id, 'offer', c.pc.localDescription); } catch { drop(id, true); }
  };
  const one = async (s: Sig) => {
    const id = s.from;
    try {
      if (s.kind === 'offer') {
        const c = make(id);
        await c.pc.setRemoteDescription(s.data); c.remote = true;
        await addIce(c, [...(early.get(id) ?? []), ...c.pend.splice(0)]); early.delete(id);
        const ans = await c.pc.createAnswer(); await c.pc.setLocalDescription(ans);
        sendSig(id, 'answer', c.pc.localDescription);
      } else if (s.kind === 'answer') {
        const c = conns.get(id); if (!c || c.pc.signalingState !== 'have-local-offer') return;
        await c.pc.setRemoteDescription(s.data); c.remote = true; await addIce(c, c.pend.splice(0));
      } else {
        const list: RTCIceCandidateInit[] = Array.isArray(s.data) ? s.data : [s.data], c = conns.get(id);
        if (!c) { early.set(id, [...(early.get(id) ?? []), ...list].slice(-30)); return; }
        if (c.remote) await addIce(c, list); else c.pend.push(...list);
      }
    } catch { drop(id, true); }
  };

  const start = async () => {
    if (on) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('এই ব্রাউজারে মাইক্রোফোন চলে না (https লাগে)');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    for (const path of ['/mall/ice', '/my/call/config']) {
      try { const c = await api<{ ice_servers: RTCIceServer[] }>(path, { silent: true }); if (c.ice_servers?.length) { ice = c.ice_servers; break; } } catch { /* পরের উপায় */ }
    }
    audioCtx(); muted = false; on = true; // ব্যবহারকারীর ক্লিকের ভেতরেই অডিও চালু (অটোপ্লে-ব্লক এড়াতে)
  };
  const stop = () => { on = false; try { void actx?.close(); } catch { /* ignore */ } actx = null; comp = null; [...conns.keys()].forEach((k) => drop(k)); stream?.getTracks().forEach((t) => t.stop()); stream = null; early.clear(); };
  const setMuted = (m: boolean) => { muted = m; stream?.getAudioTracks().forEach((t) => { t.enabled = !m; }); };
  const tick = (peers: Map<string, Peer>, self: { x: number; z: number }, meId: string, now: number) => {
    if (!on) return;
    let n = conns.size;
    peers.forEach((p) => {
      const id = p.id.slice(1), d = Math.hypot(p.x - self.x, p.z - self.z), c = conns.get(id);
      if (!p.v) { if (c) drop(id); return; }
      if (c) {
        const f = Math.max(0, Math.min(1, 1 - (d - 4) / (VOICE_NEAR - 4)));
        const target = Math.max(0.1, Math.min(1, level * (0.3 + 0.7 * f) / Math.pow(Math.max(1, conns.size), 0.35)));
        setGain(c, target); // দূরে গেলে কমে, কাছে এলে পুরো জোরে
        if (d > VOICE_FAR || (c.pc.connectionState !== 'connected' && now - c.born > 10000)) drop(id, true);
        return;
      }
      if (d <= VOICE_NEAR && n < VOICE_MAX && meId && Number(meId) < Number(id) && (retry.get(id) ?? 0) < now) { n++; void connect(id); }
    });
    conns.forEach((_, id) => { if (!peers.has('u' + id)) drop(id); });
  };
  return {
    start, stop, setMuted, tick,
    getLevel: () => level,
    setLevel: (v: number) => { level = Math.max(0.05, Math.min(1, v)); try { localStorage.setItem('mall-voice-level2', String(level)); } catch { /* ignore */ } },
    active: () => on, isMuted: () => muted, busy: () => [...conns.values()].some((c) => c.pc.connectionState !== 'connected'),
    count: () => [...conns.values()].filter((c) => c.pc.connectionState === 'connected').length,
    handle: (sigs: Sig[]) => { if (!on) return; sigs.forEach((s) => { chain = chain.then(() => one(s)); }); },
  };
}

/* ============================ অন্য মানুষ (রিয়েলটাইম) ============================
   লগইন করা থাকলে: সার্ভার (POST /api/mall/sync, ~০.৪ সেকেন্ডে একবার) — সব ডিভাইসের সব ইউজার একসাথে, নাম-ছবিসহ, চ্যাটসহ।
   লগইন না থাকলে: শুধু একই ডিভাইসের অন্য ট্যাব (BroadcastChannel)। */
type Peer = { id: string; name: string; photo: string; x: number; z: number; r: number; w: number; a: number; seen: number; v?: boolean; g?: 'f' | 'm' };
type ChatMsg = { id: number; from: string; name: string; avatar: string | null; body: string; to: string | null; at: number; mine: boolean };
type Who = { id: string; name: string; photo: string | null; x: number; z: number; me?: boolean; v?: boolean; g?: 'f' | 'm' };
type SyncRes = { peers: { id: string; name: string; photo?: string | null; x: number; z: number; r: number; w: number; a: number; v?: boolean; g?: 'f' | 'm' }[]; count: number; who?: Who[]; chat: ChatMsg[]; last: number; sig?: Sig[]; sigLast?: number; me?: string };
type NetOpts = { enabled: () => boolean; onChat: (m: ChatMsg[]) => void; onWho: (w: Who[], total: number) => void };
function createNet(getSelf: () => { x: number; z: number; r: number; w: number; a: number }, getProfile: () => Profile, o: NetOpts) {
  const id = Math.random().toString(36).slice(2, 8);
  let bc: BroadcastChannel | null = null;
  try { bc = new BroadcastChannel('grand-mall-v1'); } catch { /* unsupported */ }
  const peers = new Map<string, Peer>();
  if (bc) bc.onmessage = (e) => {
    if (o.enabled()) return; // সার্ভার মোডে লোকাল ট্যাব-ডুপ্লিকেট দেখাই না
    const m = e.data;
    if (!m || !m.id || m.id === id) return;
    if (m.t === 'bye') { peers.delete(m.id); return; }
    const p = peers.get(m.id) ?? { id: m.id, name: 'অতিথি', photo: '', x: m.x ?? 0, z: m.z ?? 0, r: 0, w: 0, a: 0, seen: 0 };
    if (m.t === 'hello') { p.name = m.name || 'অতিথি'; p.photo = m.photo || ''; } else Object.assign(p, { x: m.x, z: m.z, r: m.r, w: m.w, a: m.a });
    p.seen = performance.now(); peers.set(m.id, p);
  };
  const state = { count: 1, server: false };
  const voice = createVoice((to, kind, data) => post('/mall/signal', { to, kind, data }, { silent: true }).catch(() => {}));
  let sigLast = 0, meId = '';
  let lv = 0, lp = 0, lh = 0, ls = 0, lw = 0, last = 0, inflight = false, fails = 0, closed = false;

  const sync = async (now: number) => {
    inflight = true; ls = now;
    try {
      const wantWho = now - lw > 3000; if (wantWho) lw = now;
      const r = await post<SyncRes>('/mall/sync', { ...getSelf(), since: last, who: wantWho ? 1 : 0, v: voice.active() ? 1 : 0, g: getProfile().gender === 'female' ? 'f' : 'm', sig: sigLast }, { silent: true });
      if (closed) return;
      fails = 0; state.server = true; state.count = r.count;
      const seen = new Set<string>(), t = performance.now();
      for (const q of r.peers) {
        const k = 'u' + q.id; seen.add(k);
        const p = peers.get(k) ?? { id: k, name: q.name, photo: '', x: q.x, z: q.z, r: 0, w: 0, a: 0, seen: 0 };
        Object.assign(p, { name: q.name, photo: q.photo || '', x: q.x, z: q.z, r: q.r, w: q.w, a: q.a, v: !!q.v, g: q.g === 'f' ? 'f' : 'm', seen: t }); peers.set(k, p);
      }
      peers.forEach((_, k) => { if (!seen.has(k)) peers.delete(k); });
      if (r.me) meId = r.me;
      if (r.sig?.length) voice.handle(r.sig);
      if (typeof r.sigLast === 'number') sigLast = Math.max(sigLast, r.sigLast);
      if (r.who) o.onWho(r.who, r.count);
      if (typeof r.last === 'number') last = Math.max(last, r.last);
      if (r.chat?.length) o.onChat(r.chat);
    } catch { fails++; } finally { inflight = false; }
  };

  const tick = (now: number) => {
    if (o.enabled()) {
      const gap = document.hidden ? (voice.active() ? 800 : 3000) : Math.min(5000, (voice.active() && voice.busy() ? 200 : 350) * (1 + fails * 3));
      if (!inflight && now - ls > gap) void sync(now);
      if (now - lv > 500) { lv = now; voice.tick(peers, getSelf(), meId, now); }
      return; // সার্ভার মোডে stale-ক্লিন সার্ভারের উত্তর দেখেই হয়
    }
    state.server = false; state.count = peers.size + 1;
    if (!bc) return;
    if (now - lh > 2000) { bc.postMessage({ t: 'hello', id, ...getProfile() }); lh = now; }
    if (now - lp > 100) { bc.postMessage({ t: 'pos', id, ...getSelf() }); lp = now; }
    peers.forEach((p, k) => { if (now - p.seen > 5000) peers.delete(k); });
  };
  const send = async (body: string, to?: string) => { await post('/mall/chat', { body, to: to || undefined }); ls = 0; /* সাথে সাথে নতুন সিঙ্ক */ };
  return {
    peers, tick, state, send, voice,
    poke: () => { ls = 0; },
    close: () => { closed = true; voice.stop(); bc?.postMessage({ t: 'bye', id }); bc?.close(); if (o.enabled()) void post('/mall/leave', undefined, { silent: true }).catch(() => {}); },
  };
}

/* ============================ মূল কম্পোনেন্ট ============================ */
const glass = 'border border-white/10 bg-slate-950/75 backdrop-blur-xl shadow-2xl shadow-black/40';
const inp = 'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-500 focus:border-cyan-400/60 focus:bg-white/10';
const btn = 'rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-3 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 active:scale-95';
const fmtHour = (h: number) => { const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60) % 60; return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

type Built = { shop: Shop; g: THREE.Group; col: Box2[]; hits: { box: THREE.Box3; p: Product }[]; idlers: { h: Human; base: number }[]; screen: (t: number) => void; light: THREE.Vector3 };

/* পণ্যের ছবি জুম: মাউস হুইল, ডাবল-ক্লিক, পিঞ্চ, ＋/− বাটন, ড্র্যাগ করে সরানো */
const ZoomImage = ({ src, alt, onErr }: { src: string; alt: string; onErr: (e: React.SyntheticEvent<HTMLImageElement>) => void }) => {
  const [s, setS] = useState(1), [o, setO] = useState({ x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>()), last = useRef(0);
  const lim = (z: number) => (z - 1) * 140;
  const cl = (x: number, y: number, z: number) => ({ x: Math.max(-lim(z), Math.min(lim(z), x)), y: Math.max(-lim(z), Math.min(lim(z), y)) });
  const zoom = (z: number) => { const n = Math.min(4, Math.max(1, z)); setS(n); setO((v) => (n === 1 ? { x: 0, y: 0 } : cl(v.x, v.y, n))); };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; last.current = Math.hypot(a.x - b.x, a.y - b.y); }
  };
  const move = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (last.current) zoom((s * d) / last.current); last.current = d;
    } else if (s > 1) setO((v) => cl(v.x + dx, v.y + dy, s));
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); last.current = 0; };
  const zb = 'grid h-9 w-9 place-items-center rounded-full bg-black/60 text-lg font-black backdrop-blur transition hover:bg-black/80 active:scale-90';
  return (
    <div className="relative h-60 w-full touch-none overflow-hidden bg-black md:h-72" style={{ cursor: s > 1 ? 'grab' : 'zoom-in' }}
      onWheel={(e) => zoom(s - e.deltaY * 0.002)} onDoubleClick={() => zoom(s > 1 ? 1 : 2.5)}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <img src={src} alt={alt} draggable={false} onError={onErr} className="h-full w-full select-none object-cover"
        style={{ transform: `translate(${o.x}px, ${o.y}px) scale(${s})`, transition: pts.current.size ? 'none' : 'transform .15s' }} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
      <div className="absolute bottom-10 right-3 z-10 flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button className={zb} onClick={() => zoom(s + 0.5)} aria-label="Zoom in">＋</button>
        <button className={zb} onClick={() => zoom(s - 0.5)} aria-label="Zoom out">−</button>
        {s > 1 && <button className={`${zb} text-xs`} onClick={() => zoom(1)}>1×</button>}
      </div>
      <span className="pointer-events-none absolute bottom-10 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold">🔍 {s.toFixed(1)}×</span>
    </div>
  );
};

export default function Page() {
  const containerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef({ f: false, b: false, l: false, r: false, s: false });
  const joyRef = useRef({ x: 0, y: 0 });
  const pausedRef = useRef(false);
  const meRef = useRef<Human | null>(null);
  const rebuildMeRef = useRef<((g: Gender) => void) | null>(null);
  const posRef = useRef({ x: 0, z: 18 });
  const tpRef = useRef<{ x: number; z: number } | null>(null);
  const sunCmdRef = useRef(false);
  const dayRef = useRef({ a: 0.65, auto: true });
  const rideCmdRef = useRef(0);
  const verRef = useRef('');

  const [shops, setShops] = useState<Shop[]>([]);
  const [profile, setProfile] = useState<Profile>({ name: 'আমি', photo: '', gender: 'male' });
  /* ---- আসল কার্ট ও ওয়ালেট (ডাটাবেস) — সাধারণ সাইটের কার্টের সাথে একই, দুই জায়গা থেকেই যোগ/কমানো যায় ---- */
  const auth = useAuth();
  const authRef = useRef(auth); authRef.current = auth;
  const shared = useCart();
  const router = useRouter();
  const balance = auth.user?.balance ?? 0;
  const cart = useMemo<CartItem[]>(() => {
    const idx = new Map<string, Product>();
    shops.forEach((sh) => sh.products.forEach((p) => { if (p.slug) idx.set(p.slug, p); }));
    return shared.items.map((i) => {
      const p = idx.get(i.id), kind = p?.kind ?? 'box', color = p?.color ?? 0x334155;
      return { id: i.id, name: i.name, price: p?.price ?? i.price, image: p?.image || mediaSrc(i.image, API_BASE) || ph(kind, color, i.name), kind, color, reward: p?.reward ?? i.reward ?? 0, count: i.qty };
    });
  }, [shared.items, shops]);
  const [co, setCo] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', note: '' });
  const [ordering, setOrdering] = useState(false);
  const [orderErr, setOrderErr] = useState('');
  const [lastOrder, setLastOrder] = useState<{ no: string; total: number } | null>(null);
  useEffect(() => {
    const u = auth.user; if (!u) return;
    setForm((f) => ({ ...f, name: f.name || u.name, phone: f.phone || u.phone || '', address: f.address || u.address || '' }));
  }, [auth.user]);
  const [score, setScore] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Sel | null>(null);
  const [hover, setHover] = useState<{ name: string; price: number } | null>(null);
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState('🏬 হাঁটুন (W A S D, Shift = দৌড়), পণ্যে ক্লিক করুন। বাইরে বাইক আছে — F চাপুন!');
  const [touch, setTouch] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [panel, setPanel] = useState<'' | 'profile' | 'shops' | 'tasks' | 'help' | 'people'>('');
  const [online, setOnline] = useState<string[]>([]);
  /* ---- রিয়েলটাইম: কারা আছে ও চ্যাট ---- */
  const [people, setPeople] = useState<Who[]>([]);
  const [onlineTotal, setOnlineTotal] = useState(1);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatTo, setChatTo] = useState<{ id: string; name: string } | null>(null);
  const [ptab, setPtab] = useState<'who' | 'chat'>('who');
  const [chatUnread, setChatUnread] = useState(0);
  const [bubble, setBubble] = useState<ChatMsg | null>(null);
  const netRef = useRef<ReturnType<typeof createNet> | null>(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [talking, setTalking] = useState(0);
  const [vlevel, setVlevel] = useState(0.8);
  const [voiceErr, setVoiceErr] = useState('');
  const panelRef = useRef(panel); panelRef.current = panel;
  const ptabRef = useRef(ptab); ptabRef.current = ptab;
  const chatEnd = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [hour, setHour] = useState(8.5);
  const [autoDay, setAutoDay] = useState(true);
  const [sid, setSid] = useState('fashion');
  const [q, setQ] = useState('');
  const [ns, setNs] = useState({ name: '', subtitle: '', style: 'market', accent: '#2563eb' });
  const [np, setNp] = useState({ name: '', price: '', image: '', kind: 'tshirt', color: '#2563eb' });
  const [rn, setRn] = useState('');
  const [riding, setRiding] = useState(false);
  const [nearBike, setNearBike] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dotsOpen, setDotsOpen] = useState(false);
  const [showMsg, setShowMsg] = useState(true);
  const [live, setLive] = useState(true);
  const [syncAt, setSyncAt] = useState('');
  const [daily, setDaily] = useState<{ date: string; done: string[] }>({ date: todayKey(), done: [] });
  const [jsonText, setJsonText] = useState('');
  const [jsonMsg, setJsonMsg] = useState('');
  const [jsonUrl, setJsonUrl] = useState('');
  const [shopTab, setShopTab] = useState<'products' | 'add' | 'shop' | 'json'>('products');
  const dailyRef = useRef(daily); dailyRef.current = daily;
  const doneToday = daily.date === todayKey() ? daily.done : [];

  /* বার্তা ৩.৫ সেকেন্ড পর নিজে লুকিয়ে যায় */
  useEffect(() => { setShowMsg(true); const t = setTimeout(() => setShowMsg(false), 3500); return () => clearTimeout(t); }, [message]);

  /* দৈনিক টাস্ক সম্পন্ন (দিনে প্রতিটি একবার, সর্বোচ্চ ৪টি) */
  const complete = (id: string) => {
    const t = todayKey(), cur = dailyRef.current.date === t ? dailyRef.current.done : [];
    const task = TASKS.find((x) => x.id === id);
    if (!task || cur.includes(id) || cur.length >= TASKS.length) return;
    const next = { date: t, done: [...cur, id] }, all = next.done.length === TASKS.length;
    dailyRef.current = next; setDaily(next); setScore((sc) => sc + task.pts + (all ? BONUS : 0));
    setMessage(`🎯 টাস্ক সম্পন্ন: ${task.title} (+${task.pts} পয়েন্ট) — আজ ${next.done.length}/${TASKS.length}${all ? ` 🎉 সব টাস্ক শেষ! বোনাস +${BONUS}` : ''}`);
  };
  const completeRef = useRef(complete); completeRef.current = complete;

  const profileRef = useRef(profile); profileRef.current = profile;
  const shopsRef = useRef(shops); shopsRef.current = shops;
  const total = cart.reduce((s, i) => s + i.price * i.count, 0);
  const cartCount = cart.reduce((s, i) => s + i.count, 0);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => {
    const check = () => setTouch(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    check(); window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /* ---- লোড / সেভ ---- */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ls = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
        if (ls) {
          if (ls.profile) setProfile({ ...ls.profile, gender: ls.profile.gender === 'female' ? 'female' : 'male' }); if (ls.daily && Array.isArray(ls.daily.done)) setDaily(ls.daily);
          if (typeof ls.score === 'number') setScore(ls.score);
        }
      } catch { /* ignore */ }
      try { indexedDB.deleteDatabase('grand-mall'); } catch { /* ignore */ } // পুরনো লোকাল ক্যাশ মুছে ফেলা — মলে শুধু API-র ডেটা থাকবে
      let cur: Shop[] = [];
      const remote = await loadRemote();
      if (remote) { cur = mergeRemote([], remote.raw); verRef.current = remote.ver; setSyncAt(nowStr()); }
      if (!alive) return;
      setShops(cur); setSid(cur[0]?.id ?? ''); setLoaded(true);
      if (!remote) setMessage('⚠️ API থেকে ডেটা আনা যায়নি — API লিংক ও নেটওয়ার্ক চেক করুন');
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify({ profile, score, daily })); } catch { /* ignore */ }
  }, [loaded, profile, score, daily]);
  /* লগইন করা থাকলে অ্যাকাউন্টের নাম ও প্রোফাইল ছবি কার্টুনে বসে (লোকাল সেভ করা পুরনো প্রোফাইলের ওপরে) */
  useEffect(() => {
    const u = auth.user; if (!loaded || !u) return;
    setProfile((p) => ({ name: (u.name || p.name || 'আমি').slice(0, 16), photo: u.avatar || p.photo, gender: p.gender === 'female' ? 'female' : 'male' }));
  }, [auth.user?.name, auth.user?.avatar, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { rebuildMeRef.current?.(profile.gender === 'female' ? 'female' : 'male'); meRef.current?.setName(profile.name, profile.photo); }, [profile]);
  const uploadAvatar = async (f: File) => {
    if (!auth.user) { setProfile((p) => ({ ...p })); return; }
    try {
      const fd = new FormData(); fd.append('file', await compressImage(f, 640));
      await api('/me/avatar', { method: 'POST', body: fd });
      await auth.refresh(); setMessage('✅ প্রোফাইল ছবি বদলেছে — কার্টুনের মুখে দেখুন');
    } catch (e) { setMessage('❌ ছবি আপলোড হয়নি: ' + (e instanceof Error ? e.message : '')); }
  };
  useEffect(() => { if (shops.length && !shops.some((x) => x.id === sid)) setSid(shops[0].id); }, [shops, sid]);

  /* ---- রিয়েলটাইম সিঙ্ক: নির্দিষ্ট সময় পরপর + ট্যাবে ফিরলে API চেক; বদলালেই মলে আপডেট ---- */
  const sync = async (manual = false) => {
    const r = await loadRemote();
    if (!r) { if (manual) setMessage('❌ API থেকে ডেটা আনা যায়নি — লিংক ও নেটওয়ার্ক দেখুন'); return; }
    setSyncAt(nowStr());
    if (r.ver === verRef.current) { if (manual) setMessage('✅ ডেটা আগের মতোই আছে — কোনো পরিবর্তন নেই'); return; }
    verRef.current = r.ver;
    setShops((prev) => mergeRemote(prev, r.raw));
    setMessage('🔄 নতুন ডেটা লাইভ লোড হয়েছে');
  };
  const syncRef = useRef(sync); syncRef.current = sync;
  useEffect(() => {
    if (!loaded || !live) return;
    const run = () => { if (!document.hidden) syncRef.current(); };
    const id = setInterval(run, LIVE_MS);
    document.addEventListener('visibilitychange', run);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', run); };
  }, [loaded, live]);

  /* ============================ 3D দৃশ্য ============================ */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !loaded) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfd8f0, 25, 260);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 700);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.toneMappingExposure = 1.05;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.5;

    const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x3a4252, 1.6); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    const coarsePtr = window.matchMedia('(pointer: coarse)').matches;
    sun.castShadow = true; sun.shadow.mapSize.set(coarsePtr ? 2048 : 4096, coarsePtr ? 2048 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.5;
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
    scene.add(sun, sun.target);
    const pool = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xfff1dc, 0, 30, 2); scene.add(l); return l; });

    const sky = makeSky(); scene.add(sky);
    const skyU = (sky.material as THREE.ShaderMaterial).uniforms;
    const outdoors = addOutdoors(scene);
    const updateOutdoors = outdoors.update;
    const city = addCity(scene);
    outdoors.col.push(...city.col);
    const street = addStreetDetail(scene);

    const textureLoader = new THREE.TextureLoader(); textureLoader.setCrossOrigin('anonymous');
    const glowMat = M(0xeaf8ff, 0.5, 0, 0xbde9ff, 2.2);
    const built = new Map<string, Built>();

    /* ---------- মলের কাঠামো (দোকানের সংখ্যা অনুযায়ী লম্বা হয়) ---------- */
    let shell: THREE.Group | null = null, shellBack = 0, shellCol: Box2[] = [];
    const needBack = () => { const zs = shopsRef.current.map((s) => s.z); return Math.min(-115, (zs.length ? Math.min(...zs) : -14) - 22); };
    const mkShell = (backZ: number) => {
      if (shell) { scene.remove(shell); disposeTree(shell); }
      shellBack = backZ; shellCol = [];
      shellCol.push(
        { minX: -29, maxX: -28, minZ: backZ, maxZ: 24 }, { minX: 28, maxX: 29, minZ: backZ, maxZ: 24 },
        { minX: -29, maxX: 29, minZ: backZ - 1, maxZ: backZ },
        { minX: -26.7, maxX: -25.3, minZ: 23.3, maxZ: 24.7 }, { minX: 25.3, maxX: 26.7, minZ: 23.3, maxZ: 24.7 },
      );
      const len = 24 - backZ, cz = (24 + backZ) / 2, s = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(57, len), new THREE.MeshPhysicalMaterial({ map: tileTex('#2a3447', '#323e55', Math.round(57 / 4), Math.round(len / 4)), roughnessMap: grimeTex(Math.round(57 / 8), Math.round(len / 8)), roughness: 0.5, metalness: 0.02, clearcoat: 0.55, clearcoatRoughness: 0.1, envMapIntensity: 1.5 }));
      floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, cz); floor.receiveShadow = true; s.add(floor);
      const wallM = M(0x1a2338, 0.5, 0.3);
      for (const sx of [-28.5, 28.5]) { const w = add(s, bx(1, 14, len), wallM, sx, 7, cz); w.receiveShadow = true; }
      add(s, bx(58, 14, 1), wallM, 0, 7, backZ - 0.5);
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(57, len), new THREE.MeshStandardMaterial({ color: 0xa8d8ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide }));
      roof.rotation.x = Math.PI / 2; roof.position.set(0, 14, cz); s.add(roof);
      const nB = Math.floor(len / 9), beams = new THREE.InstancedMesh(bx(57, 0.35, 0.5), M(0x2b3550, 0.4, 0.7), nB), m4 = new THREE.Matrix4();
      for (let i = 0; i < nB; i++) { m4.setPosition(0, 14, 24 - i * 9); beams.setMatrixAt(i, m4); }
      beams.castShadow = true; s.add(beams);
      for (const rx of [-22, -11, 0, 11, 22]) { const r = add(s, bx(0.3, 0.3, len), M(0x2b3550, 0.4, 0.7), rx, 14, cz); r.castShadow = true; }
      const nL = Math.floor(len / 10), bars = new THREE.InstancedMesh(bx(6, 0.15, 0.5), glowMat, nL);
      for (let i = 0; i < nL; i++) { m4.setPosition(0, 13.7, 20 - i * 10); bars.setMatrixAt(i, m4); }
      s.add(bars);
      for (const sx of [-7.3, 7.3]) add(s, bx(0.1, 0.02, len), M(0x22d3ee, 0.3, 0, 0x22d3ee, 2), sx, 0.03, cz);
      for (let z = -8; z > backZ + 10; z -= 38) for (const sx of [-4.6, 4.6]) {
        add(s, cy(0.7, 0.55, 1.2, 16), M(0x2b2f3a), sx, 0.6, z); add(s, sp(1.1, 16, 12), M(0x1f8a4c, 0.8, 0), sx, 2.1, z).castShadow = true; add(s, sp(0.7, 12, 10), M(0x2f9e44, 0.8, 0), sx + 0.4, 2.8, z + 0.2);
        shellCol.push({ minX: sx - 0.8, maxX: sx + 0.8, minZ: z - 0.8, maxZ: z + 0.8 });
      }
      for (const sx of [-26, 26]) add(s, bx(1.4, 14, 1.4), M(0x2b3550, 0.4, 0.7), sx, 7, 24);
      add(s, bx(54, 1.2, 1.2), M(0x2b3550, 0.4, 0.7), 0, 13.2, 24);
      const arch = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.4), new THREE.MeshBasicMaterial({ map: signTexture('GRAND MALL', 'FUTURE SHOPPING EXPERIENCE', 0x38bdf8), side: THREE.DoubleSide }));
      arch.position.set(0, 10.6, 23.6); s.add(arch);
      shell = s; scene.add(s);
    };

    /* ---------- দোকান তৈরি (স্ট্রিমিং) ---------- */
    const buildShop = (shop: Shop): Built => {
      const g = new THREE.Group();
      g.position.set(shop.x, 0, shop.z); g.rotation.y = shop.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      const col: Box2[] = [], idlers: Built['idlers'] = [];
      const acc = M(shop.accent, 0.3, 0.5), dark = M(0x131a2a, 0.35, 0.6), metal = M(0x64748b, 0.25, 0.85), wood = M(0x6b4a2e, 0.55, 0.1), white = M(0xe5e9f0, 0.25, 0.2);
      const led = M(shop.accent, 0.3, 0.2, shop.accent, 2.5);
      const glassM = new THREE.MeshStandardMaterial({ color: 0x9edfff, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
      const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, shadow = true) => {
        const k = add(g, bx(w, h, d), m, x, y, z); k.castShadow = shadow; k.receiveShadow = true; return k;
      };
      const solid = (lx: number, lz: number, w: number, d: number) => {
        const c = Math.round(Math.cos(g.rotation.y)), s = Math.round(Math.sin(g.rotation.y));
        const wx = shop.x + lx * c + lz * s, wz = shop.z - lx * s + lz * c;
        const sw = Math.abs(w * c) + Math.abs(d * s), sd = Math.abs(w * s) + Math.abs(d * c);
        col.push({ minX: wx - sw / 2, maxX: wx + sw / 2, minZ: wz - sd / 2, maxZ: wz + sd / 2 });
      };

      const sf = new THREE.Mesh(new THREE.PlaneGeometry(18, 20), new THREE.MeshStandardMaterial({ map: tileTex('#d8dde6', '#c4cad6', 9, 10), roughness: 0.3 }));
      sf.rotation.x = -Math.PI / 2; sf.position.y = 0.03; sf.receiveShadow = true; g.add(sf);
      add(g, pl(3.4, 19), M(shop.accent, 0.9, 0), 0, 0.05, 0, 1, 1, 1, -Math.PI / 2);

      // দেয়াল
      for (const s of [-1, 1]) { box(0.4, 10, 20, acc, s * 8.9, 5, 0); solid(s * 8.9, 0, 0.4, 20); }
      box(18, 10, 0.4, dark, 0, 5, -9.9); solid(0, -9.9, 18, 0.4);
      const slat = add(g, pl(17.4, 9.4), new THREE.MeshStandardMaterial({ map: slatTex(), roughness: 0.55 }), 0, 4.7, -9.68);
      slat.receiveShadow = true;

      // সামনের দিক
      box(18, 3.4, 0.5, dark, 0, 8.3, 10);
      for (const gx of [-5.5, 5.5]) { add(g, bx(7, 6.6, 0.1), glassM, gx, 3.3, 10); solid(gx, 9.9, 7, 0.4); }
      for (const fx of [-2, 2, -9, 9]) box(0.3, 6.6, 0.4, metal, fx, 3.3, 10);
      add(g, new THREE.PlaneGeometry(14, 3.0), new THREE.MeshBasicMaterial({ map: signTexture(shop.name, shop.subtitle, shop.accent) }), 0, 8.3, 10.27);
      const awn = box(18.4, 0.25, 2.4, awnMat(shop.accent), 0, 6.9, 11.1, false); awn.rotation.x = 0.18;
      box(14.4, 0.1, 0.1, led, 0, 9.85, 10.3, false);
      for (const lz of [-5, 3]) box(15, 0.12, 0.35, glowMat, 0, 9.7, lz, false);
      for (const s of [-1, 1]) box(0.12, 0.15, 19.4, led, s * 8.5, 9.6, 0, false);

      // শেলফ (দুই পাশ + পেছনে, ৪ থাক, নিচে LED)
      const planks = (cx: number, cz: number, w: number, d: number, vertical: boolean) => {
        SHELF_Y.forEach((y) => { box(w, 0.08, d, wood, cx, y, cz); box(w - 0.1, 0.03, d - 0.1, led, cx, y - 0.06, cz, false); });
        if (vertical) { box(0.12, 5.6, d, dark, cx + (cx < 0 ? -0.6 : 0.6), 2.8, cz); box(w, 0.78, d, dark, cx, 0.39, cz); }
        else { box(w, 5.6, 0.12, dark, cx, 2.8, cz - 0.6); box(w, 0.78, d, dark, cx, 0.39, cz); }
      };
      for (const s of [-1, 1]) { planks(s * 8.0, -2.45, 1.2, 12.2, true); solid(s * 8.0, -2.45, 1.3, 12.3); }
      planks(0, -9.1, 15.8, 1.2, false); solid(0, -9.1, 15.8, 1.3);

      // টেবিল (৮টি) — উপরে শোকেস পণ্য
      for (const cz of TABLE_Z) for (const cx of TABLE_X) {
        box(2.0, 1.6, 1.2, white, cx, 0.8, cz); box(2.05, 0.08, 1.25, led, cx, 1.62, cz, false); solid(cx, cz, 2.0, 1.2);
      }

      // পেছনের স্ক্রিন (চলমান)
      const sc = document.createElement('canvas'); sc.width = 768; sc.height = 300;
      const sx = sc.getContext('2d')!, stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
      const draw = (t: number) => {
        const gr = sx.createLinearGradient(0, 0, 768, 300); gr.addColorStop(0, hex(shop.accent)); gr.addColorStop(1, '#0b1220');
        sx.fillStyle = gr; sx.fillRect(0, 0, 768, 300);
        sx.fillStyle = 'rgba(255,255,255,.14)'; sx.beginPath(); sx.arc(384 + 260 * Math.sin(t * 0.8), 150, 120, 0, 7); sx.fill();
        sx.fillStyle = '#fff'; sx.font = '900 64px Arial'; sx.textAlign = 'center'; sx.fillText(shop.name, 384, 170, 720); stex.needsUpdate = true;
      };
      draw(0);
      box(9.4, 3.9, 0.2, dark, 0, 7.75, -9.55);
      add(g, new THREE.PlaneGeometry(9, 3.5), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }), 0, 7.75, -9.43);

      // মানুষ
      const hs = [...shop.id].reduce((a, c) => a + c.charCodeAt(0), 0);
      const cashier = buildHuman({ shirt: shop.accent, pants: 0x0f172a, skin: hs % 2 ? 0xb87555 : 0xe0ac8a, female: hs % 3 === 0, style: hs % 3 === 0 ? 'long' : 'short', hair: hs % 2 ? 0x17120f : 0x3b2314, beard: hs % 7 === 0 });
      cashier.group.position.set(-5.4, 0, 4.6); cashier.group.rotation.y = Math.PI; g.add(cashier.group); idlers.push({ h: cashier, base: Math.PI }); solid(-5.4, 4.6, 0.8, 0.8);
      const browser = buildHuman({ shirt: [0xef4444, 0xf8fafc, 0xfacc15, 0x14b8a6][hs % 4], skin: [0xd9a07c, 0x8d5a3b, 0xe0ac8a, 0xb87555][hs % 4], female: hs % 2 === 0, style: (['bun', 'cap', 'long', 'short'] as const)[hs % 4], glasses: hs % 5 === 0, bag: PAL[(hs * 3) % PAL.length], beard: hs % 2 === 1 && hs % 3 === 1 });
      browser.group.position.set(3.6, 0, 7.2); g.add(browser.group); idlers.push({ h: browser, base: 0 }); solid(3.6, 7.2, 0.9, 0.9);
      box(3.6, 1.4, 1.3, dark, -5.4, 0.7, 6); box(3.6, 0.08, 1.4, wood, -5.4, 1.42, 6); solid(-5.4, 6, 3.6, 1.3);

      // ---- বাড়তি সাজ: ক্যাশ মনিটর, মানিকিন, ঝুড়ি, সেল স্ট্যান্ড, পোস্টার, আরো ক্রেতা ----
      box(0.5, 0.34, 0.04, M(0x0b1d3a, 0.2, 0.3, 0x1d4ed8, 0.8), -5.4, 1.75, 5.7, false); box(0.5, 0.14, 0.4, metal, -4.6, 1.56, 6.1, false);
      if (shop.style === 'fashion') for (const mx of [-6.8, 6.8]) {
        const mq = buildHuman({ shirt: shop.accent, pants: 0x111827, skin: 0xd1d5db, style: 'bald' });
        mq.group.position.set(mx, 0, 8.2); mq.group.rotation.y = Math.PI + (mx < 0 ? 0.3 : -0.3); g.add(mq.group); solid(mx, 8.2, 0.9, 0.9);
      }
      for (let k = 0; k < 3; k++) box(0.55, 0.25, 0.4, M(0xdc2626, 0.6, 0.1), 7.2, 0.13 + k * 0.26, 4.5);
      solid(7.2, 4.5, 0.6, 0.5);
      box(0.9, 1.3, 0.08, dark, -3.6, 0.65, 8.8); solid(-3.6, 8.8, 0.9, 0.2);
      const stand = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.22), new THREE.MeshBasicMaterial({ map: signTexture('SALE', 'UP TO 50% OFF', shop.accent) }));
      stand.position.set(-3.6, 0.9, 8.85); g.add(stand);
      for (const [px, ry] of [[-8.66, Math.PI / 2], [8.66, -Math.PI / 2]] as const) for (const pz of [-4, 3]) {
        const po = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.3), new THREE.MeshBasicMaterial({ map: signTexture(shop.name, 'BIG SALE - NEW ARRIVALS', shop.accent) }));
        po.position.set(px, 7.4, pz); po.rotation.y = ry; g.add(po);
      }
      ([[0, -0.8, 0.6], [6.4, 6.4, 2.6]] as const).forEach(([ex, ez, ry], n) => {
        const c = buildHuman({ shirt: PAL[(hs + n * 3) % PAL.length], pants: [0x1e293b, 0x7c2d12][n], skin: [0xe0ac8a, 0x8d5a3b][n], female: (hs + n) % 2 === 0, style: (['long', 'cap'] as const)[n], glasses: n === 1 });
        c.group.position.set(ex, 0, ez); g.add(c.group); idlers.push({ h: c, base: ry }); solid(ex, ez, 0.9, 0.9);
      });

      // ---- বাস্তব দোকানের সাজ: ভরা শেলফ, ঝুলন্ত বাতি, ট্রলি, ম্যাট, সিসি ক্যামেরা ----
      {
        const fr = rng(hs * 131 + 7), items: { x: number; y: number; z: number; s: number; h: number; c: number; cyl: boolean }[] = [];
        const pal = shop.style === 'tech' ? [0x0f172a, 0x1e293b, 0xcbd5e1, 0x64748b, shop.accent]
          : shop.style === 'home' ? [0x6b4a2e, 0x16a34a, 0xf1f5f9, 0xd97706, 0x38bdf8]
          : shop.style === 'fashion' ? PAL : [0xef4444, 0xf59e0b, 0x16a34a, 0xfacc15, 0x2563eb, 0xf1f5f9, 0xec4899];
        for (let i = Math.max(shop.products.length, 8); i < SLOTS.length; i++) {
          const sl = SLOTS[i], n = 2 + Math.floor(fr() * 2), side = sl.ry !== 0;
          for (let j = 0; j < n; j++) {
            const along = (j - (n - 1) / 2) * 0.36, fash = shop.style === 'fashion';
            const cyl = (shop.style === 'market' || shop.style === 'home') && fr() < 0.55, h = fash ? 0.1 + fr() * 0.2 : 0.28 + fr() * 0.5, sz = fash ? 0.34 : 0.24 + fr() * 0.1;
            items.push({ x: sl.x + (side ? (fr() - 0.5) * 0.3 : along), y: sl.y + h / 2, z: sl.z + (side ? along : (fr() - 0.5) * 0.3), s: sz, h, c: pal[Math.floor(fr() * pal.length)], cyl });
          }
        }
        const mk = (geo: THREE.BufferGeometry, list: typeof items) => {
          if (!list.length) return;
          const im = new THREE.InstancedMesh(geo, M(0xffffff, 0.55, 0.1), list.length), m4 = new THREE.Matrix4(), cc = new THREE.Color();
          list.forEach((it, k) => { m4.compose(new THREE.Vector3(it.x, it.y, it.z), new THREE.Quaternion(), new THREE.Vector3(it.s, it.h, it.s)); im.setMatrixAt(k, m4); im.setColorAt(k, cc.setHex(it.c)); });
          g.add(im);
        };
        mk(bx(1, 1, 1), items.filter((it) => !it.cyl)); mk(cy(0.5, 0.5, 1, 10), items.filter((it) => it.cyl));
      }
      const shade = M(0xf8fafc, 0.4, 0.2, 0xfff1c2, 0.7);
      for (const cz of TABLE_Z) for (const cx of TABLE_X) { add(g, cy(0.012, 0.012, 3.2, 4), metal, cx, 7.9, cz); add(g, cy(0.12, 0.5, 0.5, 14), shade, cx, 6.1, cz); }
      const trolley = (tx: number, tz: number, ry: number) => {
        const t = new THREE.Group(); t.position.set(tx, 0, tz); t.rotation.y = ry; g.add(t);
        add(t, bx(0.8, 0.05, 1.2), metal, 0, 0.3, 0); for (const sx2 of [-0.4, 0.4]) add(t, bx(0.04, 0.4, 1.2), metal, sx2, 0.5, 0);
        add(t, bx(0.8, 0.4, 0.04), metal, 0, 0.5, -0.6); add(t, bx(0.8, 0.04, 0.04), dark, 0, 0.98, 0.62);
        for (const sx2 of [-0.35, 0.35]) for (const sz2 of [-0.5, 0.5]) add(t, sp(0.06), dark, sx2, 0.08, sz2);
        solid(tx, tz, 0.9, 1.3);
      };
      trolley(-1.4, 8.8, 0.3); trolley(1.0, 9.0, -0.2);
      add(g, pl(3.4, 1.4), M(0x111827, 0.9, 0), 0, 0.06, 10.9, 1, 1, 1, -Math.PI / 2);
      for (const cxm of [-8.3, 8.3]) { add(g, sp(0.14), dark, cxm, 9.3, 9.4); add(g, bx(0.1, 0.1, 0.3), metal, cxm, 9.5, 9.4); }

      // পণ্য: ৩D ডিসপ্লে স্ট্যান্ড — ছবি + নাম + দাম + মডেল নং
      const localBoxes: { box: THREE.Box3; p: Product }[] = [], frameM = M(0x0b1220, 0.4, 0.5), baseM = M(0x1e293b, 0.4, 0.6);
      shop.products.slice(0, MAX_PRODUCTS).forEach((p, i) => {
        const sl = SLOTS[i], k = sl.s, pw = 0.8 * k, ph2 = 0.52 * k, lh = 0.26 * k;
        const grp = new THREE.Group(); grp.position.set(sl.x, sl.y, sl.z); grp.rotation.y = sl.ry; g.add(grp);
        add(grp, bx(0.86 * k, 0.07 * k, 0.34 * k), baseM, 0, 0.035 * k, 0);
        const tilt = new THREE.Group(); tilt.position.set(0, 0.07 * k, 0.06 * k); tilt.rotation.x = -0.14; grp.add(tilt);
        add(tilt, bx(pw + 0.08, lh + 0.05, 0.06 * k), frameM, 0, lh / 2, 0);
        add(tilt, pl(pw, lh), labelMat(p), 0, lh / 2, 0.032 * k);
        add(tilt, bx(pw + 0.08, ph2 + 0.08, 0.07 * k), frameM, 0, lh + 0.04 + ph2 / 2, 0);
        add(tilt, pl(pw, ph2), photoMat(p, textureLoader), 0, lh + 0.04 + ph2 / 2, 0.037 * k);
        localBoxes.push({ box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(sl.x, sl.y + 0.46 * k, sl.z), new THREE.Vector3(1.05 * k, 0.95 * k, 1.05 * k)), p });
      });
      scene.add(g); g.updateMatrixWorld(true);
      const hits = localBoxes.map((h) => ({ p: h.p, box: h.box.applyMatrix4(g.matrixWorld) }));
      return { shop, g, col, hits, idlers, screen: draw, light: new THREE.Vector3(shop.x, 7.5, shop.z) };
    };
    const drop = (id: string) => { const b = built.get(id); if (!b) return; scene.remove(b.g); disposeTree(b.g); built.delete(id); };

    /* ---------- খেলোয়াড় ও পথচারী ---------- */
    const player = new THREE.Group(); player.position.set(posRef.current.x, 0, posRef.current.z); scene.add(player);
    const mkMe = (g?: Gender) => (g === 'female' ? buildHuman({ shirt: 0xdb2777, skin: 0xd9a07c, female: true, style: 'long', hair: 0x2a1a10 }) : buildHuman({ shirt: 0x2563eb, skin: 0xc98262, style: 'short' }));
    let meGender: Gender = profileRef.current.gender === 'female' ? 'female' : 'male';
    let me = mkMe(meGender);
    player.add(me.group); meRef.current = me; me.setName(profileRef.current.name, profileRef.current.photo);
    rebuildMeRef.current = (g: Gender) => {
      if (g === meGender) return;
      meGender = g;
      const was = me.group;
      player.remove(was); disposeTree(was);
      me = mkMe(g); player.add(me.group); meRef.current = me;
      me.setName(profileRef.current.name, profileRef.current.photo);
      if (riding) { me.setRide(true); me.group.scale.setScalar(0.62); me.group.position.set(0, 0.37, 0.15); }
    };

    const looks: HumanOpts[] = [
      { shirt: 0xef4444, skin: 0xb87555, female: true, style: 'long' }, { shirt: 0xf8fafc, skin: 0xe0ac8a, hair: 0x3b2314, style: 'cap' }, { shirt: 0x16a34a, skin: 0x8d5a3b, glasses: true },
      { shirt: 0xfacc15, skin: 0xd9a07c, hair: 0x5b3a1e, female: true, style: 'bun' }, { shirt: 0x8b5cf6, skin: 0xc98262, style: 'bald' }, { shirt: 0xf97316, skin: 0xa66a47, female: true, style: 'long', hair: 0x2a1a10 },
      { shirt: 0x0ea5e9, skin: 0xe0ac8a, hair: 0xb45309, style: 'short' }, { shirt: 0xec4899, skin: 0x8d5a3b, female: true, style: 'short', glasses: true },
      { shirt: 0x1d4ed8, skin: 0xd9a07c, style: 'short', pants: 0x7c2d12 }, { shirt: 0x14b8a6, skin: 0xb87555, female: true, style: 'bun' },
      { shirt: 0xf1f5f9, skin: 0x8d5a3b, style: 'cap', glasses: true }, { shirt: 0xdc2626, skin: 0xe0ac8a, female: true, style: 'long', hair: 0x5b3a1e },
    ];
    const walkers = looks.map((o, i) => {
      const h = buildHuman({ ...o, bag: i % 3 === 0 ? PAL[(i * 3) % PAL.length] : undefined, beard: !o.female && i % 4 === 2, longSleeve: i % 5 === 1, ...(i === 5 ? { style: 'hijab' as const, outfit: 'dress' as const, hair: 0x1e3a8a } : {}), ...(i === 3 ? { outfit: 'dress' as const } : {}) });
      h.group.scale.setScalar(0.94 + (i % 4) * 0.035); scene.add(h.group);
      return { h, x: [-3.2, -1.2, 1.2, 3.2][i % 4], z: 10 - i * 22, dir: i % 2 ? 1 : -1, sp: 1.8 + (i % 3) * 0.5, ph: i * 1.7, amt: 0 };
    });

    let walk = 0, amt = 0;
    const net = createNet(() => ({ x: player.position.x, z: player.position.z, r: player.rotation.y, w: walk, a: amt }), () => profileRef.current, {
      enabled: () => !!authRef.current.user,
      onWho: (w, n) => { setPeople(w); setOnlineTotal(Math.max(1, n)); },
      onChat: (msgs) => {
        setChat((prev) => { const ids = new Set(prev.map((m) => m.id)); const add = msgs.filter((m) => !ids.has(m.id)); return add.length ? [...prev, ...add].slice(-120) : prev; });
        const inc = msgs.filter((m) => !m.mine);
        if (inc.length) {
          const seenNow = panelRef.current === 'people' && ptabRef.current === 'chat';
          if (!seenNow) { setChatUnread((c) => c + inc.length); setBubble(inc[inc.length - 1]); }
        }
      },
    });
    netRef.current = net;
    const avatars = new Map<string, { h: Human; key: string; g: 'f' | 'm' }>();
    const timer = setInterval(() => {
      if (document.hidden) net.tick(performance.now()); // ট্যাব লুকালে rAF বন্ধ হয়, তাই ভয়েস/সিঙ্ক এখান থেকে চলে
      const n = [...net.peers.values()].map((p) => p.name);
      setOnline((prev) => (prev.join('|') === n.join('|') ? prev : n));
      setTalking(net.voice.count());
      if (!net.state.server) { setOnlineTotal(net.state.count); setPeople((pv) => (pv.length ? [] : pv)); }
      if (dayRef.current.auto) setHour(Math.round((((((dayRef.current.a / (Math.PI * 2)) * 24 + 6) % 24) + 24) % 24) * 10) / 10);
    }, 1000);

    /* ---------- ইনপুট ---------- */
    let yaw = 0, pitch = 0.5, camDist = 11;
    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tmp = new THREE.Vector3();
    let down: { id: number; x: number; y: number; moved: number; t: number } | null = null;
    const el = renderer.domElement;
    const pickAt = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      let best: { p: Product; shop: string; d: number } | null = null;
      for (const b of built.values()) for (const h of b.hits) {
        if (!ray.ray.intersectBox(h.box, tmp)) continue;
        const d = tmp.distanceTo(ray.ray.origin);
        if (d < 60 && (!best || d < best.d)) best = { p: h.p, shop: b.shop.name, d };
      }
      return best as { p: Product; shop: string; d: number } | null;
    };
    let hoverId = '', lastHover = 0;
    const hoverCheck = (e: PointerEvent) => {
      if (tipRef.current) tipRef.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
      const now = performance.now(); if (now - lastHover < 70) return; lastHover = now;
      const h = pickAt(e.clientX, e.clientY), id = h ? h.p.id : '';
      if (id !== hoverId) { hoverId = id; setHover(h ? { name: h.p.name, price: h.p.price } : null); el.style.cursor = h ? 'pointer' : 'grab'; }
    };
    const onDown = (e: PointerEvent) => {
      if (down) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; sunCmdRef.current = false;
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down) { if (e.pointerType === 'mouse') hoverCheck(e); return; }
      if (e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down.x = e.clientX; down.y = e.clientY; down.moved += Math.abs(dx) + Math.abs(dy);
      yaw -= dx * 0.005; pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.7, 1.15);
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      if (down.moved < 8 && performance.now() - down.t < 500) { const h = pickAt(e.clientX, e.clientY); if (h) { setQty(1); setSelected({ ...h.p, shop: h.shop }); completeRef.current('view'); } }
      down = null;
    };
    const onWheel = (e: WheelEvent) => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 3, 22); };
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp); el.addEventListener('wheel', onWheel, { passive: true });

    const setKey = (e: KeyboardEvent, v: boolean) => {
      const tg = (e.target as HTMLElement)?.tagName; if (tg === 'INPUT' || tg === 'SELECT') return;
      const k = keysRef.current, key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') k.f = v; if (key === 's' || key === 'arrowdown') k.b = v;
      if (key === 'a' || key === 'arrowleft') k.l = v; if (key === 'd' || key === 'arrowright') k.r = v;
      if (key === 'shift') k.s = v;
      if (v && key === 'q') yaw += 0.15; if (v && key === 'e') yaw -= 0.15;
    };
    const kd = (e: KeyboardEvent) => {
      setKey(e, true);
      const tg = (e.target as HTMLElement)?.tagName;
      if (e.key.toLowerCase() === 'f' && !e.repeat && tg !== 'INPUT' && tg !== 'SELECT') rideCmdRef.current = 1;
    };
    const ku = (e: KeyboardEvent) => setKey(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

    const resize = () => {
      const w = container.clientWidth || 1, h = container.clientHeight || 1;
      camera.aspect = w / h; camera.fov = w / h < 0.8 ? 72 : 60; camera.updateProjectionMatrix(); renderer.setSize(w, h);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(container);

    /* ---------- মোটরসাইকেল ও দোকান-প্রবেশ ---------- */
    const moto = buildMoto(); moto.g.position.set(10, 0, 30); scene.add(moto.g);
    let riding = false, vel = 0, dirX = 0, dirZ = -1, nearLast = false, curShop = '';
    const inShop = (x: number, z: number) => {
      for (const b of built.values()) if (Math.abs(x - b.shop.x) < 10 && Math.abs(z - b.shop.z) < 9.5) return b.shop;
      return null;
    };
    const toggleRide = () => {
      if (riding) {
        riding = false; me.setRide(false); me.group.scale.setScalar(1); me.group.position.set(0, 0, 0);
        const a = player.rotation.y;
        moto.g.position.set(player.position.x, 0, player.position.z); moto.g.rotation.y = a;
        player.position.x += Math.cos(a) * 1.8; player.position.z -= Math.sin(a) * 1.8;
        setRiding(false); setMessage('🚶 বাইক থেকে নামলেন।'); return;
      }
      if (inShop(player.position.x, player.position.z)) { setMessage('🏪 দোকানের ভেতরে বাইক চলে না — বাইরে এসে F চাপুন।'); return; }
      const d = Math.hypot(moto.g.position.x - player.position.x, moto.g.position.z - player.position.z);
      if (d > 6) {
        const a = player.rotation.y;
        moto.g.position.set(player.position.x - Math.cos(a) * 3, 0, player.position.z + Math.sin(a) * 3); moto.g.rotation.y = a;
        setMessage('🏍️ বাইক আপনার পাশে এসেছে — আবার F চাপুন।'); return;
      }
      riding = true; me.setRide(true); me.group.scale.setScalar(0.62); me.group.position.set(0, 0.37, 0.15);
      player.position.set(moto.g.position.x, 0, moto.g.position.z); player.rotation.y = moto.g.rotation.y;
      vel = 0; camDist = Math.max(camDist, 14);
      setRiding(true); setMessage('🏍️ বাইকে উঠেছেন! W A S D = চালান, Shift = টার্বো'); completeRef.current('ride');
    };

    /* ---------- মূল লুপ ---------- */
    const R = 0.5;
    const blocked = (x: number, z: number) => {
      const hit = (c: Box2) => x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R;
      if (shellCol.some(hit)) return true;
      if (z > 55 && outdoors.col.some(hit)) return true;
      if (riding && inShop(x, z)) return true;
      for (const b of built.values()) if (Math.abs(b.shop.z - z) < 14 && b.col.some(hit)) return true;
      return false;
    };
    const clock = new THREE.Clock(), camTarget = new THREE.Vector3(), sunDir = new THREE.Vector3(), moon = new THREE.Vector3();
    let raf = 0, lastList: Shop[] | null = null, frame = 0, firstCam = true;
    mkShell(needBack());

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime; frame++;
      const px = player.position.x, pz = player.position.z;

      /* দিন-রাত */
      const D = dayRef.current; if (D.auto && !pausedRef.current) D.a += dt * 0.02;
      const ca = Math.cos(D.a);
      sunDir.set(ca * 0.5, Math.sin(D.a), -0.85 * ca).normalize();
      const elv = sunDir.y, dayF = sm(-0.08, 0.3, elv), dusk = (1 - sm(0, 0.4, elv)) * sm(-0.15, 0.05, elv);
      const zen = mix3(mix3(NZ, DZ, dayF), SZ, dusk * 0.6), hor = mix3(mix3(NH, DH, dayF), SH, dusk * 0.85);
      const sunC = mix3([1, 0.55, 0.25], [1, 0.96, 0.86], sm(0.05, 0.5, elv));
      skyU.zenith.value.set(zen[0], zen[1], zen[2]); skyU.horizon.value.set(hor[0], hor[1], hor[2]);
      skyU.sunDir.value.copy(sunDir); skyU.sunCol.value.set(sunC[0], sunC[1], sunC[2]); skyU.night.value = 1 - dayF;
      sky.position.copy(camera.position);
      (scene.fog as THREE.Fog).color.setRGB(hor[0], hor[1], hor[2], THREE.SRGBColorSpace);
      hemi.color.setRGB(hor[0], hor[1], hor[2], THREE.SRGBColorSpace); hemi.intensity = 0.25 + 1.45 * dayF;
      const L = elv > 0 ? sunDir : moon.copy(sunDir).negate();
      sun.position.set(px + L.x * 90, Math.max(8, L.y * 90), pz + L.z * 90); sun.target.position.set(px, 0, pz);
      sun.intensity = 1.9 * sm(0, 0.4, elv) + 0.35 * sm(0, 0.3, -elv);
      if (elv > 0) sun.color.setRGB(sunC[0], sunC[1], sunC[2], THREE.SRGBColorSpace); else sun.color.setRGB(0.55, 0.65, 1, THREE.SRGBColorSpace);
      const cloudRGB = mix3(mix3([0.25, 0.28, 0.4], [1, 1, 1], dayF), [1, 0.7, 0.55], dusk * 0.6);

      /* দোকান স্ট্রিমিং */
      if (lastList !== shopsRef.current) {
        lastList = shopsRef.current;
        const map = new Map(lastList.map((s) => [s.id, s]));
        [...built.keys()].forEach((id) => { const s = map.get(id); if (!s || s !== built.get(id)!.shop) drop(id); });
        const nb = needBack(); if (nb !== shellBack) mkShell(nb);
      }
      let nearest: Shop | null = null, nd = Infinity;
      const far = Math.abs(px) > 90;
      for (const s of lastList) {
        const dz = s.z - pz, b = built.get(s.id);
        if (b) { if (far || dz < -105 || dz > 70) drop(s.id); continue; }
        if (!far && dz > -80 && dz < 45 && Math.abs(dz) < nd) { nd = Math.abs(dz); nearest = s; }
      }
      if (nearest && (frame % 2 === 0 || built.size < 3)) built.set((nearest as Shop).id, buildShop(nearest as Shop));

      /* পয়েন্ট লাইট পুল */
      const near = [...built.values()].sort((a, b) => Math.abs(a.shop.z - pz) - Math.abs(b.shop.z - pz)).slice(0, 4);
      pool.forEach((l, i) => { const b = near[i]; if (b) { l.position.copy(b.light); l.intensity = 40 * (0.5 + 0.9 * (1 - dayF)); } else l.intensity = 0; });

      if (tpRef.current) { player.position.set(tpRef.current.x, 0, tpRef.current.z); tpRef.current = null; firstCam = true; }

      if (!pausedRef.current) {
        const k = keysRef.current, j = joyRef.current;
        let ix = (k.r ? 1 : 0) - (k.l ? 1 : 0) + j.x, iz = (k.f ? 1 : 0) - (k.b ? 1 : 0) - j.y;
        const len = Math.hypot(ix, iz);
        if (len > 1) { ix /= len; iz /= len; }

        const on = len > 0.08, inMall = player.position.z < 24 && Math.abs(player.position.x) < 28;
        const top = riding ? (k.s ? 30 : 20) * (inMall ? 0.5 : 1) : (k.s ? 15 : 7.5);
        vel += ((on ? top * Math.min(1, len) : 0) - vel) * Math.min(1, dt * (riding ? 2.2 : 30));
        if (on) {
          const sin = Math.sin(yaw), cos = Math.cos(yaw);
          const mx = -sin * iz + cos * ix, mz = -cos * iz - sin * ix, n = Math.hypot(mx, mz) || 1;
          dirX = mx / n; dirZ = mz / n;
          let diff = Math.atan2(-dirX, -dirZ) - player.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          player.rotation.y += diff * Math.min(1, dt * (riding ? 4 : 12));
        }
        if (riding) { dirX = -Math.sin(player.rotation.y); dirZ = -Math.cos(player.rotation.y); }
        if (vel > 0.05) {
          const spd = vel * dt;
          const nx = THREE.MathUtils.clamp(player.position.x + dirX * spd, -330, 330);
          const okX = !blocked(nx, player.position.z); if (okX) player.position.x = nx;
          const nz = THREE.MathUtils.clamp(player.position.z + dirZ * spd, shellBack - 80, 150);
          const okZ = !blocked(player.position.x, nz); if (okZ) player.position.z = nz;
          if (riding && (!okX || !okZ)) vel *= 0.6;
        } else if (!on) vel = 0;
        if (!riding) {
          if (on) { walk += dt * (k.s ? 13 : 9); amt = Math.min(1, amt + dt * 6); } else amt = Math.max(0, amt - dt * 6);
        } else {
          amt = 0; const spin = (vel * dt) / 0.63; moto.wf.rotation.x -= spin; moto.wr.rotation.x -= spin;
        }
        me.update(walk, amt, t);
        posRef.current = { x: player.position.x, z: player.position.z };
        if (riding) { moto.g.position.set(player.position.x, 0, player.position.z); moto.g.rotation.y = player.rotation.y; }

        walkers.forEach((n) => {
          if (Math.abs(n.z - pz) > 75) n.z = THREE.MathUtils.clamp(pz - 60 + Math.random() * 100, shellBack + 6, 26);
          const nr = Math.hypot(n.x - px, n.z - pz) < 2.4;
          n.amt += ((nr ? 0 : 1) - n.amt) * Math.min(1, dt * 6);
          if (!nr) { n.z += n.dir * n.sp * dt; n.ph += dt * n.sp * 3.2; if (n.z < shellBack + 6) n.dir = 1; if (n.z > 26) n.dir = -1; }
          n.h.group.position.set(n.x, 0, n.z); n.h.group.rotation.y = n.dir < 0 ? 0 : Math.PI; n.h.update(n.ph, n.amt, t);
        });
        for (const b of built.values()) {
          if (Math.abs(b.shop.z - pz) > 45) continue;
          b.idlers.forEach((i) => { i.h.group.rotation.y = i.base + Math.sin(t * 0.5 + i.base) * 0.2; i.h.update(0, 0, t); });
          if (frame % 3 === 0 && Math.abs(b.shop.z - pz) < 38) b.screen(t);
        }
        updateOutdoors(t, dt, dayF, cloudRGB);
        city.update(t, dt, dayF);
        street.update(t, dt);
      }

      /* বাইকের হেডলাইট, কাছাকাছি বাইক, দোকানে প্রবেশের বার্তা, F কমান্ড */
      moto.lamp.intensity = riding ? 250 * (1 - dayF) : 0;
      if (frame % 10 === 0) {
        const nb = !riding && Math.hypot(moto.g.position.x - px, moto.g.position.z - pz) < 6;
        if (nb !== nearLast) { nearLast = nb; setNearBike(nb); }
        const sh = inShop(player.position.x, player.position.z), sid2 = sh ? sh.id : '';
        if (sid2 !== curShop) { curShop = sid2; if (sh) { setMessage(`🏪 ${sh.name} এ প্রবেশ করেছেন`); completeRef.current('shop'); } }
      }
      if (rideCmdRef.current) { rideCmdRef.current = 0; toggleRide(); }

      /* অন্য মানুষ */
      net.tick(performance.now());
      net.peers.forEach((p) => {
        let a = avatars.get(p.id);
        const pg: 'f' | 'm' = p.g === 'f' ? 'f' : 'm';
        if (a && a.g !== pg) { const old = a.h.group; scene.remove(old); disposeTree(old); avatars.delete(p.id); a = undefined; } // লিঙ্গ বদলালে নতুন মডেল
        if (!a) {
          const c = [...p.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
          const h = pg === 'f'
            ? buildHuman({ shirt: [0xdb2777, 0x8b5cf6, 0xf59e0b, 0x14b8a6, 0xef4444][c % 5], skin: [0xd9a07c, 0xe0ac8a, 0xc98262][c % 3], female: true, style: c % 3 === 0 ? 'bun' : 'long', hair: 0x2a1a10 })
            : buildHuman({ shirt: [0x2563eb, 0x22c55e, 0xf97316, 0xa855f7, 0x06b6d4][c % 5], skin: [0xc98262, 0xb87555, 0xe0ac8a][c % 3], style: c % 3 === 0 ? 'cap' : 'short' });
          h.group.position.set(p.x, 0, p.z); scene.add(h.group); a = { h, key: '', g: pg }; avatars.set(p.id, a);
        }
        const key = p.name + p.photo.length;
        if (a.key !== key) { a.h.setName(p.name, p.photo); a.key = key; }
        a.h.group.position.x += (p.x - a.h.group.position.x) * 0.25; a.h.group.position.z += (p.z - a.h.group.position.z) * 0.25;
        a.h.group.rotation.y = p.r; a.h.update(p.w, p.a, t);
      });
      avatars.forEach((a, id) => { if (!net.peers.has(id)) { scene.remove(a.h.group); disposeTree(a.h.group); avatars.delete(id); } });

      /* "সূর্য দেখুন" বাটন */
      if (sunCmdRef.current) {
        const ty = Math.atan2(-sunDir.x, -sunDir.z), tp = THREE.MathUtils.clamp(-0.2 - Math.max(0, elv) * 0.55, -0.7, 0.2);
        let dy = ty - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        yaw += dy * 0.08; pitch += (tp - pitch) * 0.08;
        if (Math.abs(dy) < 0.02 && Math.abs(tp - pitch) < 0.02) sunCmdRef.current = false;
      }

      const up = Math.max(0, -pitch), h = Math.sin(pitch) * camDist, d = Math.cos(pitch) * camDist;
      camTarget.set(player.position.x + Math.sin(yaw) * d, Math.max(0.6, 2 + h), player.position.z + Math.cos(yaw) * d);
      if (firstCam) { camera.position.copy(camTarget); firstCam = false; } else camera.position.lerp(camTarget, 0.12);
      camera.lookAt(player.position.x, 2.4 + up * 14, player.position.z);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf); clearInterval(timer); net.close(); netRef.current = null; meRef.current = null; ro.disconnect();
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); el.removeEventListener('wheel', onWheel);
      built.forEach((b) => disposeTree(b.g)); built.clear();
      disposeTree(scene);
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [loaded]);

  /* ============================ অ্যাকশন ============================ */
  const addSelected = () => {
    if (!selected) return;
    if (!selected.slug) return setMessage('⚠️ এই পণ্য ডাটাবেসে নেই — কার্টে নেওয়া যাবে না');
    if (selected.stock != null && selected.stock <= 0) return setMessage('❌ এই পণ্যের স্টক শেষ');
    shared.add({ id: selected.slug, name: selected.name, price: selected.price, reward: selected.reward, image: selected.image }, qty);
    setLastOrder(null);
    setMessage(`✅ ${selected.name} কার্টে যোগ হয়েছে!`); setSelected(null); complete('cart');
  };
  const changeQty = (id: string, d: number) => {
    const it = shared.items.find((i) => i.id === id); if (!it) return;
    if (it.qty + d <= 0) shared.remove(id); else shared.setQty(id, it.qty + d);
  };
  /* Checkout: লগইন না থাকলে লগইন পেজে নেয়; থাকলে ঠিকানা নিয়ে ডাটাবেসে আসল অর্ডার তৈরি করে */
  const checkout = () => {
    if (!cart.length) return setMessage('🛒 কার্ট খালি।');
    if (!auth.user) { setMessage('🔐 অর্ডার করতে আগে লগইন করুন'); router.push('/login?next=/real_shop'); return; }
    setOrderErr(''); setCo(true);
  };
  const placeOrder = async () => {
    setOrderErr(''); setOrdering(true);
    try {
      const o = await post<{ order_no: string; total: number }>('/orders', { ...form, items: shared.items.map((i) => ({ id: i.id, qty: i.qty })) });
      shared.clear(); setScore((sc) => sc + cartCount * 100); setLastOrder({ no: o.order_no, total: o.total }); setCo(false);
      setMessage(`🎉 অর্ডার সফল! নম্বর ${o.order_no}`); auth.refresh();
    } catch (e) { setOrderErr((e as Error).message); } finally { setOrdering(false); }
  };

  const shop = shops.find((s) => s.id === sid);
  const patchShop = (id: string, f: (s: Shop) => Shop) => setShops(shops.map((s) => (s.id === id ? f(s) : s)));
  const addShop = () => {
    if (shops.length >= MAX_SHOPS) return setMessage(`❌ সর্বোচ্চ ${MAX_SHOPS}টি দোকান`);
    const slot = nextSlots(shops, 1)[0];
    if (!slot) return setMessage('❌ আর খালি জায়গা নেই');
    if (!ns.name.trim()) return setMessage('✏️ দোকানের নাম দিন');
    const id = 's' + Date.now().toString(36);
    setShops([...shops, { id, name: ns.name.trim().toUpperCase().slice(0, 18), subtitle: ns.subtitle.trim() || 'New Store', ...slot, accent: parseInt(ns.accent.slice(1), 16), style: ns.style, products: [] }]);
    setSid(id); setNs({ ...ns, name: '', subtitle: '' }); setMessage('🏪 নতুন দোকান তৈরি হয়েছে!');
  };
  const addProduct = () => {
    if (!shop) return;
    const price = toPrice(np.price);
    if (!np.name.trim() || !(price > 0)) return setMessage('✏️ পণ্যের নাম ও সঠিক দাম দিন');
    if (shop.products.length >= MAX_PRODUCTS) return setMessage(`❌ একটি দোকানে সর্বোচ্চ ${MAX_PRODUCTS}টি পণ্য`);
    const color = parseInt(np.color.slice(1), 16);
    patchShop(shop.id, (s) => ({ ...s, products: [...s.products, { id: 'p' + Date.now().toString(36), name: np.name.trim(), price, image: np.image ? mediaSrc(np.image, API_BASE) : IMG[np.kind] || ph(np.kind, color, np.name.trim()), kind: np.kind, color }] }));
    setNp({ ...np, name: '', price: '', image: '' }); setMessage('✅ পণ্য যোগ হয়েছে!');
  };
  const addDemo = () => {
    const need = Math.min(100, MAX_SHOPS) - shops.length;
    const slots = nextSlots(shops, Math.max(0, need));
    const extraShops = slots.map((s, i) => genShop(shops.length + i, s, 100));
    const filled = shops.map((s) => (s.products.length < 100 ? { ...s, products: [...s.products, ...genProducts(s.style, 100 - s.products.length, s.id.length * 7, s.id + '_x')] } : s));
    setShops([...filled, ...extraShops]); setMessage(`🎲 ডেমো তৈরি: মোট ${filled.length + extraShops.length}টি দোকান, প্রতিটিতে ১০০টি পণ্য`);
  };
  const importJson = (replace: boolean) => {
    try {
      const r = normalizeShops(JSON.parse(jsonText), shops, replace);
      if (!r.added && !r.products) throw new Error('কোনো বৈধ দোকান/পণ্য পাওয়া যায়নি (প্রতিটি পণ্যে name ও price দরকার)');
      setShops(r.shops); if (replace || !sid) setSid(r.shops[0]?.id ?? '');
      const m = `✅ ${r.added}টি নতুন দোকান ও ${r.products}টি পণ্য যোগ হয়েছে (মোট ${r.shops.length}টি দোকান)`;
      setJsonMsg(m); setMessage(m);
    } catch (e) { setJsonMsg('❌ ' + (e instanceof Error ? e.message : 'JSON ভুল')); }
  };
  const exportJson = () => {
    const out = shops.map((s) => ({ name: s.name, subtitle: s.subtitle, style: s.style, accent: hex(s.accent), products: s.products.map((p) => ({ name: p.name, price: p.price, kind: p.kind, color: hex(p.color), image: p.image.startsWith('data:') ? '' : p.image })) }));
    setJsonText(JSON.stringify(out, null, 2)); setJsonMsg(`📤 ${out.length}টি দোকানের ডেটা নিচে দেওয়া হলো (আপলোড করা ছবি বাদ যায়)`);
  };
  const fetchJson = async () => {
    try { const r = await fetch(jsonUrl.trim()); if (!r.ok) throw new Error('x'); setJsonText(await r.text()); setJsonMsg('✅ লিংক থেকে ডেটা এসেছে — এবার "যোগ করুন" চাপুন'); }
    catch { setJsonMsg('❌ লিংক থেকে আনা যায়নি (ভুল লিংক বা CORS বন্ধ)। ফাইল আপলোড বা সরাসরি পেস্ট করুন'); }
  };
  const resetLive = async () => {
    const r = await loadRemote();
    if (!r) return setMessage('❌ API থেকে ডেটা আনা যায়নি');
    verRef.current = r.ver; setSyncAt(nowStr());
    const next = mergeRemote([], r.raw); setShops(next); setSid(next[0]?.id ?? ''); setMessage('🔄 API-র ডেটা থেকে রিসেট হয়েছে');
  };
  const teleport = (s: Shop) => { tpRef.current = { x: 0, z: s.z }; setPanel(''); setMessage(`📍 ${s.name} এর সামনে এসেছেন`); };

  const sendChat = async () => {
    const t = chatText.trim(); if (!t) return;
    if (!auth.user) { router.push('/login?next=/real_shop'); return; }
    setChatText('');
    try { await netRef.current?.send(t, chatTo?.id); } catch (e) { setChatText(t); setMessage('❌ মেসেজ যায়নি: ' + (e instanceof Error ? e.message : '')); }
  };
  const startVoice = async () => {
    if (!auth.user) { router.push('/login?next=/real_shop'); return; }
    setVoiceErr('');
    try { await netRef.current?.voice.start(); setVlevel(netRef.current?.voice.getLevel() ?? 0.8); netRef.current?.poke(); setVoiceOn(true); setMuted(false); setMessage('🎙️ ভয়েস চালু — কাছের মানুষদের কথা শুনবেন ও তারা আপনারটা শুনবে'); }
    catch (e) {
      const m = e instanceof Error ? `${e.name} ${e.message}` : '';
      setVoiceErr(/NotAllowed|Permission|denied/i.test(m) ? 'মাইক্রোফোনের অনুমতি দিন (ব্রাউজারের অ্যাড্রেস বারের 🔒 থেকে), তারপর আবার চাপুন' : 'মাইক্রোফোন চালু করা যায়নি: ' + (e instanceof Error ? e.message : ''));
    }
  };
  const stopVoice = () => { netRef.current?.voice.stop(); setVoiceOn(false); setMuted(false); setTalking(0); };
  const changeLevel = (v: number) => { netRef.current?.voice.setLevel(v); setVlevel(v); };
  const toggleMute = () => { const m = !muted; netRef.current?.voice.setMuted(m); setMuted(m); };
  const goPeer = (w: Who) => { tpRef.current = { x: w.x, z: w.z + 2.5 }; setPanel(''); setMessage(`📍 ${w.name} এর কাছে এসেছেন`); };
  const fmtT = (sec: number) => new Date(sec * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  useEffect(() => { if (panel === 'people' && ptab === 'chat') setChatUnread(0); }, [panel, ptab, chat.length]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'end' }); }, [chat.length, panel, ptab]);
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 6000); return () => clearTimeout(t); }, [bubble]);

  const joyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect(), max = r.width / 2 - 24;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > max) { dx = (dx / l) * max; dy = (dy / l) * max; }
    joyRef.current = { x: dx / max, y: dy / max }; setKnob({ x: dx, y: dy });
  };
  const joyStart = (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); joyMove(e); };
  const joyEnd = () => { joyRef.current = { x: 0, y: 0 }; setKnob({ x: 0, y: 0 }); };

  const filtered = shops.filter((s) => !q.trim() || s.name.toLowerCase().includes(q.trim().toLowerCase()));
  const isNight = hour < 5.5 || hour >= 18.5;

  /* ============================ UI ============================ */
  const closeAll = () => { setPanel(''); setCartOpen(false); setMenuOpen(false); setDotsOpen(false); };
  const togglePanel = (p: '' | 'profile' | 'shops' | 'tasks' | 'help' | 'people') => { setCartOpen(false); setMenuOpen(false); setDotsOpen(false); setPanel(panel === p ? '' : p); };
  const sheet = (w: string) => `absolute inset-x-0 bottom-0 z-50 max-h-[86dvh] overflow-y-auto rounded-t-3xl p-4 md:inset-x-auto md:bottom-auto md:right-3 md:top-16 md:max-h-[calc(100dvh-5rem)] md:rounded-3xl ${w} ${glass}`;
  const head = (icon: string, title: string, sub?: string) => (
    <div className="mb-3 flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-400/30 to-violet-500/30 text-xl">{icon}</div>
      <div className="min-w-0 flex-1 leading-tight"><div className="truncate text-[15px] font-black">{title}</div>{sub && <div className="truncate text-[11px] text-slate-400">{sub}</div>}</div>
      <button onClick={closeAll} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-sm transition hover:bg-white/20">✕</button>
    </div>
  );
  const dock: { k: string; icon: string; label: string; badge?: number; active: boolean; on: () => void }[] = [
    { k: 'shops', icon: '🏪', label: 'দোকান তালিকা', active: panel === 'shops', on: () => togglePanel('shops') },
    { k: 'people', icon: '👥', label: 'কারা আছে ও চ্যাট', badge: chatUnread || undefined, active: panel === 'people', on: () => togglePanel('people') },
    { k: 'cart', icon: '🛒', label: 'কার্ট', badge: cartCount, active: cartOpen, on: () => { setPanel(''); setMenuOpen(false); setDotsOpen(false); setCartOpen((v) => !v); } },
    { k: 'tasks', icon: '🎯', label: 'দৈনিক টাস্ক', badge: TASKS.length - doneToday.length, active: panel === 'tasks', on: () => togglePanel('tasks') },
    { k: 'profile', icon: '👤', label: 'প্রোফাইল', active: panel === 'profile', on: () => togglePanel('profile') },
    { k: 'help', icon: '📖', label: 'গাইড', active: panel === 'help', on: () => togglePanel('help') },
    { k: 'bike', icon: '🏍️', label: riding ? 'বাইক থেকে নামুন (F)' : nearBike ? 'বাইকে চড়ুন (F)' : 'বাইক ডাকুন (F)', active: riding, on: () => { rideCmdRef.current = 1; setDotsOpen(false); } },
    { k: 'refresh', icon: '🔄', label: 'ডেটা রিফ্রেশ', active: false, on: () => { setDotsOpen(false); sync(true); } },
    { k: 'set', icon: '⚙️', label: 'সেটিংস', active: menuOpen, on: () => { setPanel(''); setCartOpen(false); setDotsOpen(false); setMenuOpen((v) => !v); } },
  ];
  const menuBadge = cartCount + (TASKS.length - doneToday.length) + chatUnread;
  const tabs: ['products' | 'add' | 'shop' | 'json', string][] = [['products', '📦 পণ্য (API)']];
  const label = 'mb-1 block text-[11px] font-bold text-slate-400';

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#050811] text-white select-none">
      <div ref={containerRef} className="absolute inset-0" />

      {hover && !selected && (
        <div ref={tipRef} className="pointer-events-none fixed left-0 top-0 z-30 hidden rounded-xl border border-white/10 bg-slate-950/90 px-3 py-2 text-xs shadow-xl md:block">
          <div className="font-bold">{hover.name}</div><div className="font-black text-yellow-300">{taka(hover.price)}</div>
        </div>
      )}
      {!hover && <div ref={tipRef} className="hidden" />}

      {/* ---------- শুধু ⋮ আইকন ---------- */}
      <header className="pointer-events-none absolute right-0 top-0 z-30 p-3">
        <button onClick={() => { setPanel(''); setCartOpen(false); setMenuOpen(false); setDotsOpen((v) => !v); }} aria-label="Menu"
          className={`pointer-events-auto relative grid h-[46px] w-[46px] place-items-center rounded-2xl text-2xl font-black leading-none transition active:scale-90 ${glass} ${dotsOpen ? 'ring-1 ring-cyan-400/70' : ''}`}>
          ⋮{menuBadge > 0 ? <span className="absolute -right-1 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black">{menuBadge}</span> : null}
        </button>
      </header>

      {/* ---------- বার্তা (কয়েক সেকেন্ড পর লুকায়) ---------- */}
      {showMsg && <div key={message} className="pointer-events-none absolute left-1/2 top-[70px] z-30 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2.5 text-center text-xs leading-5 text-slate-100 shadow-xl backdrop-blur-md">{message}</div>}

      {/* ---------- তিন-ডট মেনু (সব অপশন এক জায়গায়) ---------- */}
      {dotsOpen && <button aria-label="Close menu" className="absolute inset-0 z-40 cursor-default" onClick={() => setDotsOpen(false)} />}
      {dotsOpen && (
        <nav className={`absolute right-3 top-[68px] z-50 w-60 rounded-3xl p-2 ${glass}`}>
          {dock.map((d) => (
            <button key={d.k} onClick={d.on}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13px] font-bold transition active:scale-[0.98] ${d.active ? 'bg-gradient-to-r from-cyan-400/90 to-violet-500/90 text-slate-950' : 'hover:bg-white/10'}`}>
              <span className="text-lg">{d.icon}</span><span className="flex-1">{d.label}</span>
              {d.badge ? <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">{d.badge}</span> : null}
            </button>
          ))}
          <div className="mt-1 flex justify-between border-t border-white/10 px-3 pt-2 text-xs">
            <span title="আপনার ওয়ালেট (ক্যাশব্যাক)">💰 {auth.user ? <b className="text-yellow-300">{taka(balance)}</b> : <button onClick={() => router.push('/login?next=/real_shop')} className="font-bold text-sky-300 underline">লগইন</button>}</span>
            <span>⭐ <b className="text-emerald-300">{score}</b></span>
          </div>
          <div className="px-3 pb-1 pt-1.5 text-[10px] text-slate-400">{isNight ? '🌙' : '☀️'} {fmtHour(hour)} · {shops.length}টি দোকান · {live ? '🟢 লাইভ' : '⏸ লাইভ বন্ধ'}{syncAt ? ` · ${syncAt}` : ''}</div>
        </nav>
      )}

      {/* ---------- পণ্যের বিস্তারিত ---------- */}
      {selected && (
        <div className="absolute inset-0 z-[60] grid place-items-end bg-black/60 backdrop-blur-sm md:place-items-center md:p-4" onClick={() => setSelected(null)}>
          <div className={`w-full max-w-md overflow-hidden rounded-t-3xl md:rounded-3xl ${glass}`} onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <ZoomImage src={selected.image} alt={selected.name} onErr={(e) => { (e.target as HTMLImageElement).src = ph(selected.kind, selected.color, selected.name); }} />
              <span className="absolute left-3 top-3 z-10 rounded-full bg-black/60 px-3 py-1 text-[11px] font-bold backdrop-blur">🏪 {selected.shop}</span>
              <button onClick={() => setSelected(null)} className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-sm backdrop-blur transition hover:bg-black/80" aria-label="Close">✕</button>
            </div>
            <div className="relative -mt-8 p-5 pt-0">
              <div className="text-xl font-black leading-tight">{selected.name}</div>
              <div className="mt-3 flex items-end justify-between">
                <div><div className="text-[11px] text-slate-400">একক দাম {taka(selected.price)}</div><div className="text-3xl font-black text-yellow-300">{taka(selected.price * qty)}</div></div>
                <div className="flex items-center gap-1 rounded-2xl bg-white/10 p-1">
                  <button className="h-9 w-9 rounded-xl text-lg transition hover:bg-white/10" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                  <b className="w-7 text-center">{qty}</b>
                  <button className="h-9 w-9 rounded-xl text-lg transition hover:bg-white/10" onClick={() => setQty(qty + 1)}>+</button>
                </div>
              </div>
              <button onClick={addSelected} className="mt-4 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/30 transition hover:brightness-110 active:scale-[0.98]">🛒 কার্টে নিন</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- প্রোফাইল ---------- */}
      {panel === 'profile' && (
        <section className={sheet('md:w-[360px]')}>
          {head('👤', 'আমার প্রোফাইল', 'নাম ও ছবি কার্টুনের গায়ে দেখা যাবে')}
          <div className="flex items-center gap-4 rounded-2xl bg-white/5 p-4">
            {profile.photo ? <img src={mediaSrc(profile.photo, API_BASE)} alt="" className="h-20 w-20 rounded-full border-2 border-cyan-400 object-cover" /> : <div className="grid h-20 w-20 place-items-center rounded-full bg-white/10 text-3xl">👤</div>}
            <label className={`${btn} cursor-pointer`}>📷 ছবি বাছাই করুন
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (auth.user) await uploadAvatar(f); else { try { setProfile({ ...profile, photo: await fileToDataUrl(f, 256) }); } catch { setMessage('❌ ছবি পড়া যায়নি'); } } }} />
            </label>
          </div>
          <label className={`${label} mt-3`}>আপনার নাম</label>
          <input className={inp} maxLength={16} placeholder="আপনার নাম" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <label className={`${label} mt-3`}>আমি</label>
          <div className="grid grid-cols-2 gap-2">
            {([['male', '👨 ছেলে'], ['female', '👩 মেয়ে']] as const).map(([g, l]) => (
              <button key={g} onClick={() => setProfile((p) => ({ ...p, gender: g }))}
                className={`rounded-xl py-2.5 text-xs font-black transition active:scale-95 ${(profile.gender ?? 'male') === g ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}>{l}</button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-5 text-slate-400">{auth.user ? 'লগইন করা অ্যাকাউন্টের নাম ও ছবিই কার্টুনের মুখে ও মাথার ওপরে দেখাবে।' : 'লগইন করলে অ্যাকাউন্টের নাম ও ছবি নিজে থেকেই বসবে।'} লগইন থাকলে মলের সবাই (সব ডিভাইস থেকে) আপনাকে এই নাম ও ছবিসহ দেখবে।</p>
        </section>
      )}

      {/* ---------- অনলাইন পিল (কে কে আছে — নাম ও ছবিসহ) ---------- */}
      <button onClick={() => togglePanel('people')} aria-label="কারা আছে"
        className={`absolute left-3 top-3 z-30 flex items-center gap-2 rounded-2xl px-2.5 py-1.5 text-[11px] font-black transition active:scale-95 ${glass}`}>
        <span className="flex -space-x-2">
          {(people.length ? people : []).slice(0, 4).map((w) => (
            w.photo ? <img key={w.id} src={mediaSrc(w.photo, API_BASE)} alt="" className="h-6 w-6 rounded-full border-2 border-slate-900 object-cover" />
              : <span key={w.id} className="grid h-6 w-6 place-items-center rounded-full border-2 border-slate-900 bg-cyan-500 text-[10px]">{w.name.slice(0, 1)}</span>
          ))}
        </span>
        <span><span className="text-emerald-400">●</span> {onlineTotal} জন অনলাইন{voiceOn ? (muted ? ' 🔇' : ' 🎙️') : ''}</span>
        {chatUnread > 0 && <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 text-[9px]">{chatUnread}</span>}
      </button>


      {/* ---------- নিচের নেভবার (হোম · দোকান · মেসেঞ্জার · ভয়েস · মল চ্যাট · কার্ট) ---------- */}
      <nav aria-label="মল মেনু" className={`absolute inset-x-0 bottom-0 z-40 grid grid-cols-6 items-end px-1 pt-1.5 md:inset-x-auto md:bottom-3 md:left-1/2 md:w-[460px] md:-translate-x-1/2 md:rounded-2xl ${glass}`} style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)' }}>
        {([
          { k: 'home', icon: '🏠', label: 'হোম', on: () => router.push('/'), active: false, badge: 0 },
          { k: 'shops', icon: '🏪', label: 'দোকান', on: () => togglePanel('shops'), active: panel === 'shops', badge: 0 },
          { k: 'msgr', icon: '💬', label: 'মেসেঞ্জার', on: () => router.push(auth.user ? '/mynews/chat' : '/login?next=/mynews/chat'), active: false, badge: 0 },
          { k: 'voice', icon: voiceOn ? (muted ? '🔇' : '🎙️') : '🎤', label: voiceOn ? (muted ? 'আনমিউট' : 'মিউট') : 'ভয়েস', on: () => { if (voiceOn) toggleMute(); else void startVoice(); }, active: voiceOn && !muted, badge: 0 },
          { k: 'mall', icon: '👥', label: 'মল চ্যাট', on: () => { setPtab('chat'); togglePanel('people'); }, active: panel === 'people', badge: chatUnread },
          { k: 'cart', icon: '🛒', label: 'কার্ট', on: () => { setPanel(''); setMenuOpen(false); setDotsOpen(false); setCartOpen((v) => !v); }, active: cartOpen, badge: cartCount },
        ]).map((t) => (
          <button key={t.k} onClick={t.on} aria-label={t.label} aria-pressed={t.active}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition active:scale-90 ${t.active ? 'text-cyan-300' : 'text-slate-300'}`}>
            <span className={`grid h-8 w-8 place-items-center rounded-full text-lg ${t.active ? 'bg-cyan-400/20 ring-1 ring-cyan-400/60' : ''}`}>{t.icon}</span>
            <span className="leading-none">{t.label}</span>
            {t.badge > 0 && <span className="absolute right-1.5 top-0 grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">{t.badge}</span>}
          </button>
        ))}
      </nav>

      {/* ---------- ভয়েস চালু থাকলে দ্রুত মিউট বাটন ---------- */}
      {voiceOn && (
        <button onClick={toggleMute} aria-label="মিউট/আনমিউট"
          className={`absolute bottom-24 right-5 z-30 grid h-14 w-14 place-items-center rounded-full text-2xl transition active:scale-90 ${muted ? 'bg-rose-500/90' : 'bg-emerald-500/90 shadow-lg shadow-emerald-500/40'}`}>
          {muted ? '🔇' : '🎙️'}
        </button>
      )}

      {/* ---------- নতুন মেসেজের ভাসমান বার্তা ---------- */}
      {bubble && panel !== 'people' && (
        <button onClick={() => { setPtab('chat'); setPanel('people'); setBubble(null); }}
          className="absolute bottom-40 left-1/2 z-40 flex w-[min(92vw,380px)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/90 px-3 py-2 text-left text-xs shadow-xl backdrop-blur-md">
          {bubble.avatar ? <img src={mediaSrc(bubble.avatar, API_BASE)} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cyan-500 font-black">{bubble.name.slice(0, 1)}</span>}
          <span className="min-w-0 flex-1"><b className="block truncate text-cyan-300">{bubble.name}{bubble.to ? ' (ব্যক্তিগত)' : ''}</b><span className="block truncate">{bubble.body}</span></span>
        </button>
      )}

      {/* ---------- কারা আছে ও চ্যাট ---------- */}
      {panel === 'people' && (
        <section className={sheet('md:w-[380px]')}>
          {head('👥', 'মলে এখন কারা আছে', `${onlineTotal} জন অনলাইন`)}
          {!auth.user ? (
            <div className="rounded-2xl bg-white/5 p-4 text-center text-xs leading-6 text-slate-300">
              সবার সাথে একসাথে ঘুরতে, কে আছে দেখতে ও চ্যাট করতে লগইন করুন।<br />
              <button onClick={() => router.push('/login?next=/real_shop')} className={`${btn} mt-3`}>🔐 লগইন করুন</button>
            </div>
          ) : (
            <>
              <div className="mb-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                {!voiceOn ? (
                  <>
                    <button onClick={() => void startVoice()} className={`${btn} w-full`}>🎙️ ভয়েস চালু করুন</button>
                    <p className="mt-2 text-[11px] leading-5 text-slate-400">চালু করলে {VOICE_NEAR} মিটারের মধ্যে থাকা ভয়েস-অন মানুষদের সাথে কথা বলতে পারবেন; দূরে গেলে আওয়াজ কমে যায়।</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-xs font-bold">{muted ? '🔇 আপনি মিউট' : '🎙️ ভয়েস চালু'} · <span className="text-emerald-300">{talking} জনের সাথে কথা হচ্ছে</span></span>
                      <button onClick={toggleMute} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">{muted ? '🎙️ আনমিউট' : '🔇 মিউট'}</button>
                      <button onClick={stopVoice} className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/30">বন্ধ</button>
                    </div>
                    <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-300">🔊 আওয়াজ (সর্বোচ্চ ৪×)<input type="range" min={0.05} max={1} step={0.05} value={vlevel} onChange={(e) => changeLevel(parseFloat(e.target.value))} className="h-1 flex-1 accent-emerald-400" aria-label="ভয়েসের আওয়াজ" /><span className="w-8 text-right">{Math.round(vlevel * 100)}%</span></label>
                    <p className="mt-2 text-[11px] leading-5 text-slate-400">যার পাশে {VOICE_NEAR} মিটারের মধ্যে গেলে সংযোগ হবে (🎙️ চিহ্ন দেওয়া মানুষ)। হেডফোন পরলে ইকো কমে।</p>
                  </>
                )}
                {voiceErr && <p className="mt-2 rounded-lg bg-rose-500/15 p-2 text-[11px] text-rose-300">{voiceErr}</p>}
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white/5 p-1">
                {([['who', `👥 কারা আছে (${onlineTotal})`], ['chat', `💬 চ্যাট${chatUnread ? ` (${chatUnread})` : ''}`]] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setPtab(k)} className={`rounded-xl py-2 text-[11px] font-bold transition ${ptab === k ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'}`}>{l}</button>
                ))}
              </div>

              {ptab === 'who' && (
                <div className="mt-3 max-h-[52dvh] space-y-1.5 overflow-y-auto pr-1">
                  {people.length === 0 && <div className="rounded-2xl bg-white/5 p-4 text-center text-xs text-slate-400">লোড হচ্ছে…</div>}
                  {people.map((w) => (
                    <div key={w.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2">
                      {w.photo ? <img src={mediaSrc(w.photo, API_BASE)} alt="" className="h-11 w-11 shrink-0 rounded-full border-2 border-emerald-400 object-cover" />
                        : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-emerald-400 bg-white/10 text-lg font-black">{w.name.slice(0, 1)}</span>}
                      <div className="min-w-0 flex-1 leading-tight"><div className="truncate text-[13px] font-black">{w.name}{w.me ? ' (আপনি)' : ''}</div><div className="text-[10px] text-emerald-300">● অনলাইন{w.v ? ' · 🎙️ ভয়েসে আছে' : ''}</div></div>
                      {!w.me && (
                        <div className="flex gap-1">
                          <button className="rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-bold hover:bg-white/20" title="ব্যক্তিগত মেসেজ" onClick={() => { setChatTo({ id: w.id, name: w.name }); setPtab('chat'); }}>💬</button>
                          <button className="rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-bold hover:bg-white/20" title="ওর কাছে যান" onClick={() => goPeer(w)}>📍</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {ptab === 'chat' && (
                <div className="mt-3">
                  <div className="h-[40dvh] space-y-2 overflow-y-auto rounded-2xl bg-black/25 p-2.5 md:h-72">
                    {chat.length === 0 && <p className="mt-6 text-center text-xs text-slate-400">এখনো কোনো মেসেজ নেই — সবাইকে হ্যালো বলুন 👋</p>}
                    {chat.map((m) => (
                      <div key={m.id} className={`flex items-end gap-2 ${m.mine ? 'flex-row-reverse' : ''}`}>
                        {m.avatar ? <img src={mediaSrc(m.avatar, API_BASE)} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" /> : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cyan-500 text-[11px] font-black">{m.name.slice(0, 1)}</span>}
                        <div className={`max-w-[78%] rounded-2xl px-3 py-1.5 text-xs leading-5 ${m.mine ? 'bg-cyan-500/80 text-slate-950' : 'bg-white/10'}`}>
                          {!m.mine && <b className="block text-[10px] text-cyan-300">{m.name}{m.to ? ' · ব্যক্তিগত' : ''}</b>}
                          {m.mine && m.to && <b className="block text-[10px] opacity-70">ব্যক্তিগত</b>}
                          <span className="break-words">{m.body}</span>
                          <span className="ml-2 text-[9px] opacity-60">{fmtT(m.at)}</span>
                        </div>
                      </div>
                    ))}
                    <div ref={chatEnd} />
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    <span className="text-slate-400">কাকে:</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold">{chatTo ? `🔒 ${chatTo.name}` : '🌐 সবাইকে'}</span>
                    {chatTo && <button className="text-sky-300 underline" onClick={() => setChatTo(null)}>সবাইকে করুন</button>}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input className={inp} maxLength={300} placeholder="মেসেজ লিখুন…" value={chatText} onChange={(e) => setChatText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void sendChat(); } }} />
                    <button className={`${btn} whitespace-nowrap`} onClick={() => void sendChat()}>পাঠান</button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ---------- দৈনিক টাস্ক ---------- */}
      {panel === 'tasks' && (
        <section className={sheet('md:w-[380px]')}>
          {head('🎯', 'দৈনিক টাস্ক', `আজ ${doneToday.length}/${TASKS.length} সম্পন্ন`)}
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all" style={{ width: `${(doneToday.length / TASKS.length) * 100}%` }} /></div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">প্রতিদিন {TASKS.length}টি টাস্ক, প্রতিটি দিনে একবার। সব শেষ করলে বোনাস +{BONUS} পয়েন্ট। রাত ১২টার পর টাস্ক আবার শুরু হয়।</p>
          </div>
          <div className="mt-3 space-y-2">
            {TASKS.map((t) => { const ok = doneToday.includes(t.id); return (
              <div key={t.id} className={`flex items-center gap-3 rounded-2xl border p-3 text-xs transition ${ok ? 'border-emerald-400/30 bg-emerald-500/10' : 'border-white/10 bg-white/5'}`}>
                <span className="text-xl">{ok ? '✅' : '⬜'}</span>
                <span className={`flex-1 leading-5 ${ok ? 'text-slate-400 line-through' : ''}`}>{t.title}</span>
                <b className="rounded-full bg-yellow-300/15 px-2 py-0.5 text-yellow-300">+{t.pts}</b>
              </div>); })}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 p-3 text-sm"><span className="text-slate-300">মোট পয়েন্ট</span><b className="text-lg text-emerald-300">⭐ {score}</b></div>
        </section>
      )}

      {/* ---------- নির্দেশনা ---------- */}
      {panel === 'help' && (
        <section className={sheet('md:w-[420px]')}>
          {head('📖', 'নির্দেশনা', 'কীভাবে খেলবেন ও ডেটা বদলাবেন')}
          <div className="space-y-2.5 text-[12px] leading-6 text-slate-200">
            {[
              ['🕹️', 'চলাফেরা', 'W A S D বা অ্যারো কী দিয়ে হাঁটুন, Shift চেপে দৌড়ান। মাউস ড্র্যাগ বা Q / E দিয়ে ঘুরুন, স্ক্রলে জুম। মোবাইলে বাম পাশের জয়স্টিকে চলুন, স্ক্রিনে আঙুল টেনে ঘুরুন।'],
              ['🛍️', 'কেনাকাটা', 'পণ্যে ক্লিক/ট্যাপ করলে বিস্তারিত খুলবে (ছবিতে স্ক্রল/ডাবল-ক্লিক/পিঞ্চ করে জুম করা যায়)। "কার্টে নিন" চাপুন, তারপর কার্ট থেকে Checkout করলে লগইন করে ঠিকানা দিয়ে আসল অর্ডার হবে (ক্যাশ অন ডেলিভারি, ডাটাবেসে জমা হবে)। অর্ডার সম্পন্ন হলে প্রতি পিসে ক্যাশব্যাক আপনার ওয়ালেটে যোগ হবে এবং প্রতিটি পণ্যের জন্য ১০০ পয়েন্ট পাবেন।'],
              ['🏍️', 'বাইক', 'F চাপলে বাইকে ওঠা-নামা যায় (মোবাইলে ⋮ মেনু থেকে "বাইক")। বাইক দূরে থাকলে প্রথমবার F চাপলে সেটা আপনার পাশে আসবে। দোকানের ভেতরে বাইক চলে না।'],
              ['🎯', 'দৈনিক টাস্ক', `দিনে ${TASKS.length}টি টাস্ক: দোকানে ঢোকা, পণ্য দেখা, কার্টে যোগ করা ও বাইকে চড়া। সব শেষ করলে বোনাস +${BONUS}।`],
              ['🌗', 'দিন-রাত', 'সেটিংসে স্লাইডার দিয়ে সময় বদলান, ⏸ দিয়ে থামান, "দেখুন" চাপলে ক্যামেরা সূর্য/চাঁদের দিকে ঘুরবে।'],
            ].map(([i, t, d]) => (
              <div key={t} className="rounded-2xl bg-white/5 p-3"><h3 className="font-black text-cyan-300">{i} {t}</h3><p className="mt-1">{d}</p></div>
            ))}
            <div className="rounded-2xl bg-white/5 p-3">
              <h3 className="font-black text-cyan-300">📦 দোকান ও পণ্যের ডেটা (API)</h3>
              <p className="mt-1">দোকানের নাম ও সব পণ্যের ডেটা আসে API থেকে: <b>GET /api/shops</b> (দোকান) ও <b>GET /api/products</b> (পণ্য)। লাইভ — API-র ডেটা বদলালে {LIVE_MS / 1000} সেকেন্ডের মধ্যে মলে নিজে আপডেট হয়। প্রতিটি পণ্যে <b>shopId</b> দিয়ে দোকানের সাথে জোড়া থাকে। একটি দোকানে সর্বোচ্চ {MAX_PRODUCTS}টি পণ্য, মোট {MAX_SHOPS}টি দোকান। API লিংক <b>.env.local</b>-এ <b>NEXT_PUBLIC_API_BASE</b> দিয়ে সেট হয়।</p>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-black/40 p-2 text-[10px] leading-4 text-emerald-200">{`// GET /api/shops
{ "id": "fashion", "name": "NOVA FASHION",
  "subtitle": "Premium Fashion",
  "style": "fashion", "accent": "#7c3aed" }

// GET /api/products
{ "id": "fashion-01", "shopId": "fashion",
  "name": "T-Shirt", "price": 1800,
  "kind": "tshirt", "color": "#2563eb",
  "image": "https://...jpg" }`}</pre>
              <p className="mt-2 text-slate-400">image না দিলে kind অনুযায়ী ডিফল্ট ছবি বসে; নিজের ছবির লিংক দিলে সেটাই দেখাবে। ছবি লোড না হলে নামসহ রঙিন কার্ড দেখাবে। আপনার নিজের যোগ করা দোকান আলাদা থাকে; API-র দোকান API বদলালেই বদলে যায়।</p>
            </div>
          </div>
        </section>
      )}

      {/* ---------- সেটিংস ---------- */}
      {menuOpen && (
        <section className={sheet('md:w-[340px]')}>
          {head('⚙️', 'সেটিংস')}
          <div className="rounded-2xl bg-white/5 p-3">
            <div className="mb-2 flex items-center justify-between text-xs"><b>{isNight ? '🌙 রাত' : '☀️ দিন'}</b><span className="rounded-full bg-white/10 px-2 py-0.5 font-mono">{fmtHour(hour)}</span></div>
            <input type="range" min={0} max={24} step={0.25} value={hour} className="w-full accent-cyan-400"
              onChange={(e) => { const v = Number(e.target.value); setHour(v); dayRef.current.a = ((v - 6) / 24) * Math.PI * 2; }} />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="rounded-xl bg-white/10 py-2.5 text-xs font-bold transition hover:bg-white/20" onClick={() => { dayRef.current.auto = !autoDay; setAutoDay(!autoDay); }}>{autoDay ? '⏸ সময় থামান' : '▶ সময় চালু'}</button>
              <button className="rounded-xl bg-amber-400/90 py-2.5 text-xs font-black text-slate-950 transition hover:bg-amber-300" onClick={() => { sunCmdRef.current = true; setMenuOpen(false); }}>{isNight ? '🌙' : '☀️'} দেখুন</button>
            </div>
          </div>
          <div className="mt-2 rounded-2xl bg-white/5 p-3 text-xs">
            <div className="mb-2 flex items-center justify-between"><b>{live ? '🟢 লাইভ ডেটা চালু' : '⏸ লাইভ ডেটা বন্ধ'}</b><span className="font-mono text-[10px] text-slate-400">{syncAt || '—'}</span></div>
            <div className="grid grid-cols-2 gap-2">
              <button className="rounded-xl bg-white/10 py-2.5 font-bold transition hover:bg-white/20" onClick={() => setLive((v) => !v)}>{live ? '⏸ লাইভ বন্ধ' : '▶ লাইভ চালু'}</button>
              <button className="rounded-xl bg-white/10 py-2.5 font-bold transition hover:bg-white/20" onClick={() => sync(true)}>🔄 এখনই আনুন</button>
            </div>
          </div>
          <button className="mt-2 w-full rounded-xl bg-white/10 py-2.5 text-xs font-bold transition hover:bg-white/20" onClick={() => { setPaused((v) => !v); setMenuOpen(false); }}>{paused ? '▶️ খেলা চালু করুন' : '⏸️ খেলা পজ করুন'}</button>
          <div className="mt-3 rounded-2xl bg-emerald-500/10 p-3 text-[11px] text-emerald-300">🟢 অনলাইন: {onlineTotal} জন · {profile.name}{online.length ? ', ' + online.slice(0, 6).join(', ') + (online.length > 6 ? ` +${online.length - 6}` : '') : ''}</div>
          <div className="mt-2 rounded-2xl bg-white/5 p-3 text-[11px] leading-5 text-slate-400">W A S D হাঁটা • Shift দৌড় • মাউস ড্র্যাগ / Q E ঘোরা • স্ক্রল জুম • ক্লিক = পণ্য • F = বাইক</div>
        </section>
      )}

      {/* ---------- দোকান ম্যানেজার ---------- */}
      {panel === 'shops' && (
        <section className={sheet('md:w-[430px]')}>
          {head('🏪', 'দোকান তালিকা', `${shops.length}/${MAX_SHOPS} দোকান`)}
          <input className={inp} placeholder="🔍 দোকান খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto pr-1">
            {filtered.slice(0, 150).map((s) => (
              <button key={s.id} onClick={() => { setSid(s.id); setRn(''); }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs transition ${s.id === sid ? 'bg-white/15 ring-1 ring-cyan-400/60' : 'bg-white/5 hover:bg-white/10'}`}>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: hex(s.accent) }} />
                <span className="min-w-0 flex-1"><b className="block truncate">{s.name}</b><span className="block truncate text-[10px] text-slate-400">{s.subtitle}</span></span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{s.products.length}</span>
              </button>
            ))}
            {!filtered.length && <div className="p-3 text-center text-xs text-slate-400">API থেকে কোনো দোকান পাওয়া যায়নি</div>}
          </div>

          {shop && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 p-3" style={{ background: `linear-gradient(135deg, ${hex(shop.accent)}40, transparent 70%)` }}>
              <div className="min-w-0 flex-1 leading-tight"><div className="truncate text-sm font-black">{shop.name}</div><div className="truncate text-[11px] text-slate-300">{shop.subtitle} · {shop.products.length}/{MAX_PRODUCTS} পণ্য</div></div>
              <button className={`${btn} whitespace-nowrap`} onClick={() => teleport(shop)}>📍 যান</button>
            </div>
          )}

          <div className="mt-3 grid grid-cols-1 gap-1 rounded-2xl bg-white/5 p-1">
            {tabs.map(([k, l]) => (
              <button key={k} onClick={() => setShopTab(k)} className={`rounded-xl py-2 text-[11px] font-bold transition ${shopTab === k ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'}`}>{l}</button>
            ))}
          </div>

          {shopTab === 'products' && (shop ? (
            <div className="mt-3">
              {shop.products.length === 0 && <div className="rounded-2xl bg-white/5 p-4 text-center text-xs text-slate-400">এই দোকানে এখনো কোনো পণ্য নেই</div>}
              <div className="grid grid-cols-2 gap-2">
                {shop.products.map((p) => (
                  <div key={p.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                    <img src={p.image} alt={p.name || "পণ্য"} loading="lazy" decoding="async" className="h-20 w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = ph(p.kind, p.color, p.name); }} />
                    <div className="p-2"><div className="truncate text-[11px] font-bold">{p.name}</div><div className="text-xs font-black text-yellow-300">{taka(p.price)}</div></div>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="mt-3 text-center text-xs text-slate-400">আগে একটি দোকান বাছাই করুন</p>)}

          {shopTab === 'add' && (shop ? (
            <div className="mt-3 space-y-2 rounded-2xl bg-white/5 p-3">
              <div><label className={label}>পণ্যের নাম</label><input className={inp} placeholder="যেমন: Premium T-Shirt" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} /></div>
              <div className="flex gap-2">
                <div className="flex-1"><label className={label}>ধরন</label>
                  <select className={inp} value={np.kind} onChange={(e) => setNp({ ...np, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v} className="text-black">{l}</option>)}</select></div>
                <div><label className={label}>রঙ</label><input type="color" value={np.color} onChange={(e) => setNp({ ...np, color: e.target.value })} className="h-[42px] w-14 rounded-xl bg-transparent" /></div>
              </div>
              <div><label className={label}>ছবির লিংক (খালি রাখলে ডিফল্ট ছবি)</label>
                <input className={inp} placeholder="https://...jpg" value={np.image.startsWith('data:') ? '' : np.image} onChange={(e) => setNp({ ...np, image: e.target.value.trim() })} /></div>
              <div className="flex items-end gap-2">
                <div className="flex-1"><label className={label}>দাম (৳)</label><input className={inp} type="number" min={1} placeholder="১২০০" value={np.price} onChange={(e) => setNp({ ...np, price: e.target.value })} /></div>
                <label className={`${btn} flex h-[42px] cursor-pointer items-center whitespace-nowrap`}>{np.image ? '🖼️ ছবি ✓' : '🖼️ আপলোড'}
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setNp({ ...np, image: await fileToDataUrl(f, 640) }); }} />
                </label>
              </div>
              <button className={`${btn} w-full`} onClick={addProduct}>➕ পণ্য যোগ করুন</button>
            </div>
          ) : <p className="mt-3 text-center text-xs text-slate-400">আগে একটি দোকান বাছাই করুন</p>)}

          {shopTab === 'shop' && (
            <div className="mt-3 space-y-3">
              {shop && (
                <div className="space-y-2 rounded-2xl bg-white/5 p-3">
                  <div className="text-[11px] font-bold text-cyan-300">নির্বাচিত দোকান</div>
                  <div className="flex gap-2">
                    <input className={inp} placeholder="নতুন নাম" value={rn} onChange={(e) => setRn(e.target.value)} />
                    <button className={`${btn} whitespace-nowrap`} onClick={() => { if (rn.trim()) { patchShop(shop.id, (s) => ({ ...s, name: rn.trim().toUpperCase().slice(0, 18) })); setRn(''); } }}>নাম বদলান</button>
                  </div>
                  <button className="w-full rounded-xl bg-rose-500/20 py-2.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/30"
                    onClick={() => { if (confirm(`"${shop.name}" মুছে ফেলবেন?`)) { const rest = shops.filter((s) => s.id !== shop.id); setShops(rest); setSid(rest[0]?.id ?? ''); } }}>🗑️ এই দোকান মুছুন</button>
                </div>
              )}
              <div className="space-y-2 rounded-2xl bg-white/5 p-3">
                <div className="text-[11px] font-bold text-cyan-300">নতুন দোকান খুলুন</div>
                <input className={inp} placeholder="দোকানের নাম" value={ns.name} onChange={(e) => setNs({ ...ns, name: e.target.value })} />
                <input className={inp} placeholder="ট্যাগলাইন" value={ns.subtitle} onChange={(e) => setNs({ ...ns, subtitle: e.target.value })} />
                <div className="flex gap-2">
                  <select className={inp} value={ns.style} onChange={(e) => setNs({ ...ns, style: e.target.value })}>
                    {[['fashion', 'ফ্যাশন'], ['tech', 'ইলেকট্রনিক্স'], ['home', 'ফার্নিচার'], ['market', 'গ্রোসারি']].map(([v, l]) => <option key={v} value={v} className="text-black">{l}</option>)}
                  </select>
                  <input type="color" value={ns.accent} onChange={(e) => setNs({ ...ns, accent: e.target.value })} className="h-[42px] w-14 rounded-xl bg-transparent" />
                </div>
                <button className={`${btn} w-full`} onClick={addShop}>🏪 দোকান তৈরি করুন</button>
              </div>
            </div>
          )}

          {shopTab === 'json' && (
            <div className="mt-3 space-y-2 rounded-2xl bg-white/5 p-3">
              <p className="text-[11px] leading-5 text-slate-400">একই নামের দোকান থাকলে সেখানে পণ্য যোগ হয়, নতুন নাম হলে নতুন দোকান খোলে। দোকানের ভেতরে <code>products</code> অ্যারেতে পণ্য দিন।</p>
              <textarea className={`${inp} h-32 font-mono text-[11px]`} spellCheck={false} placeholder='[{"name":"MY SHOP","products":[{"name":"পণ্য","price":500}]}]' value={jsonText} onChange={(e) => setJsonText(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <button className={btn} onClick={() => { setJsonText(SAMPLE_JSON); setJsonMsg('📄 নমুনা বসানো হয়েছে — এবার "যোগ করুন" চাপুন'); }}>📄 নমুনা</button>
                <button className={btn} onClick={exportJson}>📤 বর্তমান ডেটা</button>
                <button className={btn} onClick={() => importJson(false)}>➕ যোগ করুন</button>
                <button className="rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-black text-white transition hover:bg-rose-400" onClick={() => { if (confirm('আগের সব দোকান মুছে JSON-এর দোকান বসানো হবে। নিশ্চিত?')) importJson(true); }}>♻️ সব বদলান</button>
              </div>
              <div className="flex gap-2">
                <input className={inp} placeholder="JSON ফাইলের লিংক (https://...)" value={jsonUrl} onChange={(e) => setJsonUrl(e.target.value)} />
                <button className={`${btn} whitespace-nowrap`} onClick={fetchJson}>⬇️ আনুন</button>
              </div>
              <label className={`${btn} flex cursor-pointer justify-center`}>📁 JSON ফাইল বাছাই করুন
                <input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setJsonText(await f.text()); setJsonMsg(`📁 ${f.name} লোড হয়েছে — এবার "যোগ করুন" চাপুন`); } e.target.value = ''; }} />
              </label>
              <button className="w-full rounded-xl bg-white/10 py-2.5 text-xs font-bold transition hover:bg-white/20" onClick={addDemo}>🎲 ডেমো: ১০০টি দোকান × ১০০টি পণ্য</button>
              <button className="w-full rounded-xl bg-white/10 py-2.5 text-xs font-bold transition hover:bg-white/20" onClick={() => { if (confirm('আপনার যোগ করা দোকান মুছে API-র ডেটা থেকে নতুন করে লোড হবে। নিশ্চিত?')) resetLive(); }}>🔄 API-র ডেটা থেকে রিসেট</button>
              {jsonMsg && <p className="rounded-xl bg-black/30 p-2 text-[11px] leading-5 text-slate-200">{jsonMsg}</p>}
            </div>
          )}
        </section>
      )}

      {/* ---------- কার্ট ---------- */}
      {cartOpen && (
        <aside className={sheet('md:w-[360px]')}>
          {head('🛒', 'আমার কার্ট', `${cartCount}টি পণ্য`)}
          {lastOrder && (
            <div className="mb-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-center text-xs">
              🎉 <b>অর্ডার সফল!</b><br />নম্বর: <b className="text-yellow-300">{lastOrder.no}</b> · মোট {taka(lastOrder.total)}
              <div className="mt-2"><button onClick={() => router.push('/account?tab=orders')} className="rounded-lg bg-white/10 px-3 py-1.5 font-bold hover:bg-white/20">আমার অর্ডার দেখুন</button></div>
            </div>
          )}
          <div className="space-y-2">
            {cart.length === 0 ? <div className="rounded-2xl bg-white/5 p-6 text-center text-xs text-slate-400">🛍️<br />কার্ট এখনো খালি — পণ্যে ক্লিক করে যোগ করুন</div> : cart.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2">
                <img src={item.image} alt={item.name || "পণ্য"} loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = ph(item.kind, item.color, item.name); }} />
                <div className="min-w-0 flex-1"><div className="truncate text-xs font-bold">{item.name}</div><div className="text-[11px] text-yellow-300">{taka(item.price)}{item.reward > 0 && <span className="ml-1 text-emerald-300">+{taka(item.reward)} ক্যাশব্যাক</span>}</div></div>
                <div className="flex items-center gap-1 rounded-xl bg-white/10 p-0.5 text-xs">
                  <button onClick={() => changeQty(item.id, -1)} className="h-7 w-7 rounded-lg transition hover:bg-white/10">−</button><b className="w-5 text-center">{item.count}</b>
                  <button onClick={() => changeQty(item.id, 1)} className="h-7 w-7 rounded-lg transition hover:bg-white/10">+</button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1 rounded-2xl bg-white/5 p-3 text-xs">
            <div className="flex justify-between"><span className="text-slate-400">সাবটোটাল</span><b>{taka(total)}</b></div>
            <div className="flex justify-between"><span className="text-slate-400">ডেলিভারি চার্জ</span><b>{taka(SHIP_FEE)}</b></div>
            {cart.some((i) => i.reward > 0) && <div className="flex justify-between text-emerald-300"><span>💰 সম্পন্ন হলে ক্যাশব্যাক</span><b>+{taka(cart.reduce((a, i) => a + i.reward * i.count, 0))}</b></div>}
            <div className="flex justify-between border-t border-white/10 pt-1"><span className="text-slate-300">মোট (ক্যাশ অন ডেলিভারি)</span><b className="text-base text-yellow-300">{taka(total + (cart.length ? SHIP_FEE : 0))}</b></div>
          </div>

          {co && auth.user ? (
            <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs">
              <p className="font-bold">📦 ডেলিভারির তথ্য</p>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="নাম" className="w-full rounded-xl bg-white/10 px-3 py-2 outline-none placeholder:text-slate-500" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="মোবাইল (01XXXXXXXXX)" inputMode="tel" className="w-full rounded-xl bg-white/10 px-3 py-2 outline-none placeholder:text-slate-500" />
              <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="পুরো ঠিকানা" rows={2} className="w-full rounded-xl bg-white/10 px-3 py-2 outline-none placeholder:text-slate-500" />
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="নোট (ঐচ্ছিক)" className="w-full rounded-xl bg-white/10 px-3 py-2 outline-none placeholder:text-slate-500" />
              {orderErr && <p className="rounded-lg bg-rose-500/15 p-2 text-rose-300">{orderErr}</p>}
              <div className="flex gap-2">
                <button onClick={() => setCo(false)} className="rounded-xl bg-white/10 px-3 py-2.5 font-bold hover:bg-white/20">← ফিরুন</button>
                <button onClick={placeOrder} disabled={ordering || !cart.length} className="flex-1 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-2.5 font-black text-slate-950 disabled:opacity-40">{ordering ? 'অর্ডার হচ্ছে…' : '✅ অর্ডার নিশ্চিত করুন'}</button>
              </div>
            </div>
          ) : (
            <>
              <button onClick={checkout} disabled={!cart.length} className="mt-3 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40">{auth.user ? '✅ Checkout' : '🔐 লগইন করে Checkout'}</button>
              <button onClick={() => router.push('/cart')} className="mt-2 w-full rounded-xl bg-white/5 py-2 text-[11px] text-slate-300 hover:bg-white/10">সাধারণ সাইটের কার্ট পেজে যান →</button>
            </>
          )}
        </aside>
      )}

      {/* ---------- জয়স্টিক (শুধু টাচ ডিভাইসে) ---------- */}
      {touch && !selected && !cartOpen && !panel && !menuOpen && (
        <div className="absolute bottom-24 left-5 z-30 h-32 w-32 touch-none rounded-full border border-white/15 bg-slate-950/50 shadow-xl backdrop-blur-md"
          onPointerDown={joyStart} onPointerMove={joyMove} onPointerUp={joyEnd} onPointerCancel={joyEnd}>
          <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-gradient-to-br from-cyan-300 to-violet-400 shadow-lg" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
        </div>
      )}

      {paused && (
        <div className="absolute inset-0 z-[70] grid place-items-center bg-black/60 backdrop-blur-sm">
          <button onClick={() => setPaused(false)} className="rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 px-10 py-4 text-lg font-black text-slate-950 shadow-2xl transition active:scale-95">▶️ Resume</button>
        </div>
      )}
    </main>
  );
}
