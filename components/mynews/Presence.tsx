"use client";

/** প্রোফাইল ছবির কোণে সবুজ "অ্যাক্টিভ" ডট (অনলাইন হলে) */
export default function AvDot({ online, children }: { online?: boolean; children: React.ReactNode }) {
  return <span className="mn-avw">{children}{online && <i className="mn-dot" title="অ্যাক্টিভ আছে" aria-label="অ্যাক্টিভ আছে" />}</span>;
}
