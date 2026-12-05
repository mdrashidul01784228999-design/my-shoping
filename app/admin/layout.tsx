import type { Metadata } from "next";
import ThemeProvider from "./ThemeProvider";
import { THEME_KEY, THEMES } from "./themes";

export const metadata: Metadata = { title: "অ্যাডমিন ড্যাশবোর্ড", robots: { index: false, follow: false } };

// পেজ আঁকার আগেই সেভ করা থিম বসায়, যেন রিলোডে ডিফল্ট থিমের ঝলক না দেয়
const ids = THEMES.map((t) => t.id), light = THEMES.filter((t) => t.mode === "light").map((t) => t.id);
const init = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='dark')t='midnight';if(t==='light')t='daylight';if(${JSON.stringify(ids)}.indexOf(t)>-1){var e=document.querySelector('.adm');if(e){e.setAttribute('data-theme',t);e.setAttribute('data-mode',${JSON.stringify(light)}.indexOf(t)>-1?'light':'dark')}}}catch(e){}`;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ThemeProvider>{children}</ThemeProvider>
      <script dangerouslySetInnerHTML={{ __html: init }} />
    </>
  );
}
