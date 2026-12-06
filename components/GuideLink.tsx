"use client";

/** ফুটারের "📖 আয়ের গাইড" — প্রথমবারের গাইডটা যেকোনো সময় আবার খোলে */
export default function GuideLink() {
  return (
    <button type="button" className="hover:text-white" onClick={() => window.dispatchEvent(new Event("ms:guide"))}>📖 আয়ের গাইড</button>
  );
}
