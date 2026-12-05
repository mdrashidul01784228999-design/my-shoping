import Link from "next/link";
import JsonLd from "./JsonLd";
import { abs } from "./site";

type Faq = { q: string; a: string };
const CONTENT: Record<string, { h2: string; p: string[]; faq: Faq[] }> = {
  "/real_shop": {
    h2: "3D ভার্চুয়াল শপিং মল সম্পর্কে",
    p: [
      "My Shopings-এর 3D ভার্চুয়াল শপিং মলে আপনি ব্রাউজারেই হেঁটে বা বাইকে চড়ে মলের ভেতর ঘুরতে পারবেন, পছন্দের দোকানে ঢুকে শেলফ থেকে পণ্য দেখে সরাসরি কার্টে নিতে পারবেন।",
      "কোনো অ্যাপ ইনস্টল লাগে না — কম্পিউটার বা মোবাইলের ব্রাউজারেই চলে। চাইলে সাধারণ ওয়েবসাইট ভার্সনে গিয়ে দ্রুত সার্চ করে পণ্য কিনতে পারেন।",
    ],
    faq: [
      { q: "3D শপিং মল কী?", a: "এটি একটি অনলাইন ভার্চুয়াল মল, যেখানে আপনি দোকানে ঢুকে ঘুরে ঘুরে পণ্য দেখে কেনাকাটা করতে পারেন।" },
      { q: "এটি ব্যবহার করতে কি অ্যাপ লাগে?", a: "না, শুধু আধুনিক ব্রাউজার হলেই চলে।" },
      { q: "সাধারণ ভার্সনে কীভাবে যাব?", a: "হোম পেজে গিয়ে যেকোনো দোকান বা পণ্যের তালিকা থেকে সরাসরি কিনতে পারবেন।" },
    ],
  },
};

export default function SeoContent({ path }: { path: string }) {
  const c = CONTENT[path];
  if (!c) return null;
  return (
    <section className="mx-auto max-w-5xl px-4 py-8 text-sm leading-7 text-slate-300">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <h2 className="mb-2 text-lg font-bold">{c.h2}</h2>
      {c.p.map((t, i) => <p key={i} className="mb-3">{t}</p>)}
      <h3 className="mb-1 mt-4 font-semibold">সাধারণ প্রশ্ন</h3>
      <dl>
        {c.faq.map((f) => (
          <div key={f.q} className="mb-2">
            <dt className="font-medium">{f.q}</dt>
            <dd>{f.a}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4">
        <Link href="/" className="underline" title="সাধারণ ওয়েবসাইট">সাধারণ ওয়েবসাইটে পণ্য দেখুন</Link> ·{" "}
        <Link href="/products" className="underline">সব পণ্য</Link> · <a className="underline" href={abs("/")}>হোম</a>
      </p>
    </section>
  );
}
