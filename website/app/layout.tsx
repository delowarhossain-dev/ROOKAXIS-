import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BASE_PATH, withBasePath } from "@/lib/config";
import { Preferences } from "@/components/Preferences";
import Nav from "@/components/Nav";
import "./globals.css";

const body = localFont({
  src: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--geist", weight: "100 900", display: "swap"
});
const display = localFont({
  src: "../node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2",
  variable: "--tight", weight: "100 900", display: "swap"
});
const serif = localFont({
  src: "../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
  variable: "--instrument", style: "italic", weight: "400", display: "swap"
});
const mono = localFont({
  src: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
  variable: "--plex", weight: "500", display: "swap"
});
const bengali = localFont({
  src: "../node_modules/@fontsource/hind-siliguri/files/hind-siliguri-bengali-500-normal.woff2",
  variable: "--bengali", weight: "500", preload: false, display: "swap"
});

const title = "Rookaxis — Chess analysis for Chrome, Edge and Brave";
const description = "Review games on Chess.com and Lichess, compare engine lines and practice tactics with Rookaxis. Download the extension or try the chess playground.";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://delowarhossain-dev.github.io/ROOKAXIS-/";
const social = new URL(BASE_PATH ? withBasePath("/studio/share.jpg") : "studio/share.jpg", siteUrl.replace(/\/*$/, "/")).href;
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s — Rookaxis" },
  description,
  icons: { icon: withBasePath("/mark.svg"), apple: withBasePath("/brand/icon-master-512.png") },
  openGraph: {
    title, description, type: "website", siteName: "Rookaxis",
    images: [{ url: social, width: 1200, height: 630, alt: "Rookaxis chess extension" }]
  },
  twitter: { card: "summary_large_image", title, description, images: [social] }
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, themeColor: "#0b0c0b", colorScheme: "dark"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={[body.variable, display.variable, serif.variable, mono.variable, bengali.variable].join(" ")}>
      <body>
        <Preferences>
          <a className="skip" href="#main">Skip to content</a>
          <Nav />
          {children}
        </Preferences>
      </body>
    </html>
  );
}
