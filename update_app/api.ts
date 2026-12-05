import axios from 'axios';

/* Laravel backend: .env.local এ NEXT_PUBLIC_API_BASE=http://localhost:8000 (শেষে /api দেবেন না) */
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
const TOKEN = process.env.NEXT_PUBLIC_ADMIN_TOKEN ?? '';

export const http = axios.create({
  baseURL: `${BASE}/api`,
  timeout: 120000,
  headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : undefined,
});

export const getShops = async () => (await http.get('/shops', { params: { include: 'products' } })).data.shops as any[];
export const saveShops = async (shops: unknown[]) => (await http.put('/shops', { shops })).data;
export const importData = async (data: unknown, replace = false) => (await http.post('/import', data, { params: { replace: replace ? 1 : 0 } })).data;
export const uploadImage = async (file: File) => {
  const fd = new FormData(); fd.append('file', file);
  return (await http.post('/admin/upload', fd)).data.url as string;
};
