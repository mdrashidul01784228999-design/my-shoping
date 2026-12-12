import GameWallet from "@/components/GameWallet";

// সব গেমের পেজে গেম-ওয়ালেট (পয়েন্ট ও গেমের টাকা) — গেমের নিজের ফাইল বদলাতে হয়নি
export default function GamesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <GameWallet />
      {children}
    </>
  );
}
