import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap"
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains",
  display: "swap"
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap"
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:4173";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "ROOKAXIS v4.3 — WebGPU MCTS + Stockfish 19 + Lc0 + Maia Chrome Extension",
  description:
    "On-device C/WASM & WebGPU chess intelligence Chrome MV3 extension uniting Stockfish 19 NNUE, Leela Chess Zero, Maia Human Policy, Crazy Tal !! Brilliance, <1ms Ponder Reflex, 7-Piece Syzygy Tablebases & Bilingual AI Coach.",
  icons: { icon: "/brand/icon-master-512.png", apple: "/brand/icon-master-512.png" },
  openGraph: {
    title: "ROOKAXIS — Think. Analyze. Improve.",
    description:
      "C/WASM & WebGPU chess engine suite for Chrome: Stockfish 19 + Lc0 + Maia + <15ms PUCT MCTS + Syzygy Tablebases.",
    images: [{ url: "/brand/promo-marquee-1400x560.png", width: 1400, height: 560 }],
    type: "website"
  },
  twitter: { card: "summary_large_image", images: ["/brand/promo-marquee-1400x560.png"] }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0e14",
  colorScheme: "dark"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable} ${hindSiliguri.variable}`}>
      <body>{children}</body>
    </html>
  );
}
