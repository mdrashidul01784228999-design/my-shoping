import { Suspense } from "react";
import Account from "./Account";

export default function Page() {
  return <Suspense fallback={<p className="muted">লোড হচ্ছে…</p>}><Account /></Suspense>;
}
