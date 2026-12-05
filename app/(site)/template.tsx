/** প্রতিটি পেজ বদলালে ৩D স্লাইড-ইন ট্রানজিশন (অ্যাপের মতো) */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
