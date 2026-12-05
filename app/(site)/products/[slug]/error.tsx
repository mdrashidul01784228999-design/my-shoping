"use client";

/** পণ্যের পেজ লোডে সমস্যা হলে (API বন্ধ/সার্ভার এরর) — "পাওয়া যায়নি" না দেখিয়ে আবার চেষ্টার বাটন */
export default function ProductError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <p className="text-4xl">⚠️</p>
      <h1 className="mt-2 text-xl font-bold">পণ্যটি এখন লোড করা যাচ্ছে না</h1>
      <p className="muted mt-2 text-sm">{error?.message || "সার্ভারে সমস্যা হয়েছে"}</p>
      <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
        <button className="btn btn-gold" onClick={() => reset()}>🔄 আবার চেষ্টা করুন</button>
        <a className="btn btn-ghost" href="/products">সব পণ্য দেখুন</a>
      </div>
    </div>
  );
}
