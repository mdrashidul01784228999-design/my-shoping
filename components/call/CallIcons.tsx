import type { SVGProps } from "react";

/** কল স্ক্রিন ও চ্যাট-হেডারের SVG আইকন (ইমোজি নয় — সব ডিভাইসে একই সুন্দর দেখায়) */
type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 24): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
});

export const IcPhone = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M5 4h3.2l1.6 4.2-2 1.4a11.5 11.5 0 0 0 5.6 5.6l1.4-2L19 14.8V18a2 2 0 0 1-2.2 2A14.8 14.8 0 0 1 3 6.2 2 2 0 0 1 5 4Z" fill="currentColor" fillOpacity=".15" /></svg>
);
export const IcVideo = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><rect x="2.5" y="6" width="12.5" height="12" rx="3" fill="currentColor" fillOpacity=".15" /><path d="m15 10.5 5.2-3a.8.8 0 0 1 1.2.7v9.6a.8.8 0 0 1-1.2.7l-5.2-3" /></svg>
);
export const IcVideoOff = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M10.5 6H12a3 3 0 0 1 3 3v1.5l5.2-3a.8.8 0 0 1 1.2.7v9.6a.8.8 0 0 1-1.2.7L15 15.5M15 15.5V16a2 2 0 0 1-2 2H5.5a3 3 0 0 1-3-3V9a3 3 0 0 1 1.3-2.5" /><path d="m3 3 18 18" /></svg>
);
export const IcMic = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" fillOpacity=".15" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></svg>
);
export const IcMicOff = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M9 9v2a3 3 0 0 0 4.6 2.5M15 10.5V6a3 3 0 0 0-5.8-1" /><path d="M5.5 11a6.5 6.5 0 0 0 10.2 5.3M18.5 11a6.4 6.4 0 0 1-.6 2.7M12 17.5V21M8.5 21h7" /><path d="m3 3 18 18" /></svg>
);
export const IcFlip = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M4 9a8 8 0 0 1 13.5-3.5L20 8M20 4v4h-4M20 15a8 8 0 0 1-13.5 3.5L4 16M4 20v-4h4" /></svg>
);
export const IcHangup = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r} style={{ transform: "rotate(135deg)" }}><path d="M5 4h3.2l1.6 4.2-2 1.4a11.5 11.5 0 0 0 5.6 5.6l1.4-2L19 14.8V18a2 2 0 0 1-2.2 2A14.8 14.8 0 0 1 3 6.2 2 2 0 0 1 5 4Z" fill="currentColor" /></svg>
);
export const IcAnswer = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M5 4h3.2l1.6 4.2-2 1.4a11.5 11.5 0 0 0 5.6 5.6l1.4-2L19 14.8V18a2 2 0 0 1-2.2 2A14.8 14.8 0 0 1 3 6.2 2 2 0 0 1 5 4Z" fill="currentColor" /></svg>
);
export const IcAnswerVideo = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><rect x="2.5" y="6" width="12.5" height="12" rx="3" fill="currentColor" /><path d="m15 10.5 5.2-3a.8.8 0 0 1 1.2.7v9.6a.8.8 0 0 1-1.2.7l-5.2-3" fill="currentColor" /></svg>
);
export const IcSparkle = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M12 3.5 14 9l5.5 2L14 13l-2 5.5L10 13l-5.5-2L10 9l2-5.5Z" fill="currentColor" fillOpacity=".2" /><path d="M19 3v3M17.5 4.5h3M5 17v3M3.5 18.5h3" /></svg>
);
export const IcClose = ({ size, ...r }: P) => (
  <svg {...base(size)} {...r}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
