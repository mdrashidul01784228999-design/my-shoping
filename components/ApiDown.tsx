import Link from "next/link";

/** ডাটাবেস/API বন্ধ থাকলে এরর-স্ক্রিন বা ভুল "পাওয়া যায়নি" নয় — সুন্দর বার্তা ও আবার চেষ্টার লিংক */
export default function ApiDown({ what = "পেজটি" }: { what?: string }) {
  return (
    <div className="card mx-auto my-10 max-w-lg p-8 text-center">
      <p className="text-4xl">🔌</p>
      <h1 className="mt-2 text-xl font-bold">{what} এখন লোড করা যাচ্ছে না</h1>
      <p className="muted mt-2 text-sm">সার্ভার বা ডাটাবেস সাময়িক বন্ধ আছে। একটু পরে আবার চেষ্টা করুন।</p>
      <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
        <a className="btn btn-gold" href="">🔄 আবার চেষ্টা করুন</a>
        <Link className="btn btn-ghost" href="/">হোমে যান</Link>
      </div>
    </div>
  );
}
