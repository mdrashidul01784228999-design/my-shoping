import axios from "axios";

/* Laravel backend: .env.local এ NEXT_PUBLIC_API_BASE=http://localhost:8000 (শেষে /api দেবেন না) */
const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000").replace(/\/$/, "");

const Api = axios.create({
  baseURL: `${BASE}/api`,
  timeout: 30000,
  headers: { Accept: "application/json" },
});

export default Api;
