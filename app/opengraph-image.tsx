import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "My Shopings — Online Shop & 3D Virtual Mall";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ইংরেজি টেক্সট ব্যবহার করা হয়েছে (বাংলা ফন্ট এমবেড না করলে OG ইমেজে বাংলা ভেঙে যায়)
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#0f172a,#4c1d95)", color: "#fff" }}>
        <div style={{ fontSize: 96, fontWeight: 800 }}>My Shopings</div>
        <div style={{ fontSize: 40, marginTop: 16, opacity: 0.9 }}>Online Shop · 3D Virtual Shopping Mall</div>
      </div>
    ),
    size
  );
}
