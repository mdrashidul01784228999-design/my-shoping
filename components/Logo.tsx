import { useId } from "react";

/** My Shopings লোগো — গ্রেডিয়েন্ট স্কয়ার + শপিং ব্যাগ + সোনালি স্পার্ক (SVG, যেকোনো সাইজে ঝকঝকে) */
export function LogoMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="My Shopings লোগো" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}a`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" /><stop offset="0.55" stopColor="#6366f1" /><stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="20" y1="22" x2="44" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff3c4" /><stop offset="1" stopColor="#f5b942" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id}a)`} />
      <path d="M21 25h22l2.2 22.2a3.2 3.2 0 0 1-3.2 3.5H22a3.2 3.2 0 0 1-3.2-3.5L21 25z" fill={`url(#${id}b)`} />
      <path d="M26 29v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 33.5l1.8 3.7 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#6d28d9" opacity=".9" />
    </svg>
  );
}

export default function Logo({ size = 34, text = true, className = "", textClass = "" }: { size?: number; text?: boolean; className?: string; textClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      {text && (
        <span className={`text-[1.15rem] font-extrabold leading-none tracking-tight ${textClass}`}>
          <span className="gold-text">My</span> <span className="grad-text">Shopings</span>
        </span>
      )}
    </span>
  );
}
