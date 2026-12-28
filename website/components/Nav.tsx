"use client";

import { useEffect, useState } from "react";
import { DOWNLOAD_URL, GITHUB_RELEASES_URL, withBasePath } from "@/lib/motion";
import { Spinner, useLiveReleaseMeta } from "./Controls";
import styles from "./Nav.module.css";

const LINKS = [
  { href: "#sandbox", idx: "01", label: "Live Sandbox" },
  { href: "#studio-showcase", idx: "02", label: "Studio & Benchmarks" },
  { href: "#engines", idx: "03", label: "Architecture" },
  { href: "#hardware", idx: "04", label: "WebGPU & Hub" },
  { href: "#passport", idx: "05", label: "Passport & Awards" },
  { href: "#install", idx: "06", label: "Releases & Install" }
];

export default function Nav() {
  const rel = useLiveReleaseMeta();
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dlBusy, setDlBusy] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 180 && y > lastY + 8 && !menuOpen) setHidden(true);
      else if (y < lastY - 6 || y <= 120) setHidden(false);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [menuOpen]);

  async function quickDownload() {
    if (dlBusy) return;
    setDlBusy(true);
    try {
      const a = document.createElement("a");
      a.href = DOWNLOAD_URL;
      a.download = `rookaxis-chrome-mv3-v${rel.version}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      document.getElementById("install")?.scrollIntoView({ behavior: "smooth" });
    } finally {
      setDlBusy(false);
    }
  }

  return (
    <header className={`${styles.header} ${hidden ? styles.hidden : ""}`}>
      <div className={styles.bar}>
        {/* Cell 1: Official ROOKAXIS Lockup */}
        <a href="#hero" className={styles.brand} aria-label="ROOKAXIS Home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={withBasePath("/brand/knight-emblem-transparent.png")}
            alt=""
            width={28}
            height={28}
            className={styles.emblem}
          />
          <span className={styles.wordmark}>
            ROOK
            <svg className={styles.deltaA} width="13" height="12" viewBox="0 0 18 16" fill="none" aria-hidden="true">
              <path d="M9 1L16.8 15H13.1L9 7.2L4.9 15H1.2L9 1Z" fill="#F4F6F3" />
              <polygon points="9,10.2 12.1,15 5.9,15" fill="#B7E36A" />
            </svg>
            XIS<sup className={styles.reg}>®</sup>
          </span>
        </a>

        {/* Cell 2: Live Release Tag Link */}
        <a
          href={GITHUB_RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`${styles.metaCell} mono tnum`}
          title="View Automated GitHub Releases"
        >
          <span className={styles.liveDot} aria-hidden="true" />
          <span>v{rel.version} · MV3</span>
        </a>

        {/* Cells 3..8: Primary Navigation */}
        <nav className={styles.nav} aria-label="Primary sections">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={styles.navLink}>
              <span className={styles.navIdx}>{l.idx}</span>
              <span>{l.label}</span>
            </a>
          ))}
        </nav>

        {/* Mobile Menu Toggle (>=44x44px WCAG 2.2 AA target) */}
        <button
          type="button"
          className={styles.menuBtn}
          aria-expanded={menuOpen}
          aria-controls="rx-mobile-drawer"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="mono">{menuOpen ? "Close" : "Menu"}</span>
        </button>

        {/* Primary CTA Cell */}
        <button
          type="button"
          className={styles.ctaCell}
          onClick={quickDownload}
          disabled={dlBusy}
          aria-busy={dlBusy}
        >
          {dlBusy ? <Spinner label="Starting download" /> : null}
          <span>Download .zip</span>
          <span aria-hidden="true">&darr;</span>
        </button>
      </div>

      {/* Mobile Accessible Drawer */}
      {menuOpen ? (
        <nav id="rx-mobile-drawer" className={styles.drawer} aria-label="Mobile navigation">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={styles.drawerLink}
              onClick={() => setMenuOpen(false)}
            >
              <span className="mono" style={{ color: "var(--color-accent)" }}>
                {l.idx}
              </span>
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
