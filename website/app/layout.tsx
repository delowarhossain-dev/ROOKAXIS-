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

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").trim().replace(/\/+$/, "");
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://delowarhossain-dev.github.io/ROOKAXIS-/";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "ROOKAXIS v4.3.1 — On-Device Grandmaster Chess Engine Lab, Puzzle Solver & Opening Passport",
  description:
    "Chrome Manifest V3 chess intelligence lab uniting 3400+ Elo Stockfish 19 NNUE (64 MB 0-CPL Strict Lock), Leela Chess Zero v0.34, Maia Human Policy, C/WASM Tactical Kernel, Multi-Move Puzzle Lab, 7-Piece Syzygy Tablebases & 26-Book Opening Passport.",
  icons: {
    icon: `${basePath}/brand/icon-master-512.png`,
    apple: `${basePath}/brand/icon-master-512.png`
  },
  openGraph: {
    title: "ROOKAXIS v4.3.1 — Think. Analyze. Improve.",
    description:
      "On-device Stockfish 19 NNUE + Lc0 v0.34 + Maia + C/WASM + Multi-Move Puzzle Lab + 26-Book Opening Passport for Chrome, Brave & Edge.",
    images: [{ url: `${basePath}/brand/promo-marquee-1400x560.png`, width: 1400, height: 560 }],
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    images: [`${basePath}/brand/promo-marquee-1400x560.png`]
  }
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
