/**
 * next/font/google এর বদলে — বিল্ডের সময় ইন্টারনেট/Google Fonts লাগে না।
 * ফন্ট ব্রাউজারে app/layout.tsx এর <link> দিয়ে লোড হয়; অফলাইনে সিস্টেম ফন্টে ফলব্যাক করে।
 * API আগের মতোই: { className, style: { fontFamily }, variable }
 */
type FontObj = { className: string; style: { fontFamily: string }; variable: string };
type Opts = Record<string, unknown>;

const make = (cls: string, family: string, fallback: string) =>
  (_opts?: Opts): FontObj => ({
    className: cls,
    style: { fontFamily: `'${family}', ${fallback}` },
    variable: "",
  });

const BN = "'Noto Sans Bengali', 'Kalpurush', 'Nirmala UI', 'Vrinda', system-ui, sans-serif";
const BN_SERIF = "'Noto Serif Bengali', 'Kalpurush', 'Nirmala UI', serif";

export const Hind_Siliguri = make("font-hind-siliguri", "Hind Siliguri", BN);
export const Noto_Serif_Bengali = make("font-noto-serif-bengali", "Noto Serif Bengali", BN_SERIF);
export const Noto_Sans_Bengali = make("font-noto-sans-bengali", "Noto Sans Bengali", BN);
export const Creepster = make("font-creepster", "Creepster", "Impact, cursive, sans-serif");
export const Poppins = make("font-poppins", "Poppins", BN);
export const Bangers = make("font-bangers", "Bangers", "Impact, cursive, sans-serif");
