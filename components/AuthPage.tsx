"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import AuthForm from "./AuthForm";
import { useAuth } from "./Providers";
import { afterLoginPath } from "@/lib/nav";

/** /login ও /register — একই ফর্ম। লগইন হয়ে গেলে (বা আগে থেকেই লগইন থাকলে) নিজে থেকে সঠিক পেজে চলে যায় */
export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => { if (!loading && user) router.replace(afterLoginPath(user)); }, [loading, user, router]);

  if (loading || user) return <p className="muted py-16 text-center">অপেক্ষা করুন…</p>;

  return (
    <div className="mx-auto max-w-md">
      {mode === "login" ? (
        <>
          <h1 className="mb-1 text-center text-2xl font-extrabold">স্বাগতম <span className="gold-text">My Shopings</span>-এ</h1>
          <p className="muted mb-5 text-center text-sm">মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন</p>
        </>
      ) : (
        <>
          <h1 className="mb-1 text-center text-2xl font-extrabold"><span className="gold-text">নতুন অ্যাকাউন্ট</span></h1>
          <p className="muted mb-5 text-center text-sm">নাম, মোবাইল ও পাসওয়ার্ড — ব্যস! কিনলেই প্রতি পিসে ক্যাশব্যাক পাবেন।</p>
        </>
      )}
      <AuthForm initial={mode} />
    </div>
  );
}
