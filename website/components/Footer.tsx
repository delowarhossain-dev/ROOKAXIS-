import {
  GITHUB_ACTIONS_URL,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  VERSION,
  withBasePath
} from "@/lib/config";

export default function Footer() {
  return (
    <footer
      style={{
        position: "relative",
        zIndex: 1,
        borderTop: "1px solid var(--color-border)",
        background: "var(--color-canvas)",
        paddingTop: 56,
        paddingBottom: 36,
        overflow: "hidden"
      }}
    >
      <div className="container">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            paddingBottom: 32,
            borderBottom: "1px solid var(--color-border)"
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={withBasePath("/brand/logo-horizontal-dark.png")}
              alt="ROOKAXIS"
              width={168}
              height={42}
              style={{ height: 34, width: "auto", objectFit: "contain" }}
            />
            <span className="micro">THINK. ANALYZE. IMPROVE.</span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{ minHeight: 44 }}
            >
              <span className="mono" style={{ fontSize: 11.5 }}>
                GITHUB REPO
              </span>
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{ minHeight: 44 }}
            >
              <span className="mono" style={{ fontSize: 11.5 }}>
                RELEASES
              </span>
            </a>
            <a
              href={GITHUB_ACTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{ minHeight: 44 }}
            >
              <span className="mono" style={{ fontSize: 11.5 }}>
                CI/CD PIPELINE
              </span>
            </a>
            <a href="#hero" className="btn" style={{ minHeight: 44 }}>
              <span className="mono" style={{ fontSize: 11.5 }}>
                BACK TO TOP &uarr;
              </span>
            </a>
          </div>
        </div>

        {/* Monumental Clipped Watermark (horizontal overflow immune + pointer-events-none) */}
        <div
          aria-hidden="true"
          style={{
            overflow: "hidden",
            pointerEvents: "none",
            userSelect: "none",
            padding: "20px 0 8px"
          }}
        >
          <div
            style={{
              fontWeight: 800,
              fontSize: "clamp(3.4rem, 15.2vw, 14.2rem)",
              lineHeight: 0.84,
              letterSpacing: "-0.055em",
              color: "rgba(244, 246, 243, 0.08)",
              whiteSpace: "nowrap"
            }}
          >
            ROOKAXIS®
          </div>
        </div>

        <div
          className="mono"
          style={{
            marginTop: 16,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 12,
            fontSize: 10.5,
            letterSpacing: "0.12em",
            color: "var(--color-text-muted)"
          }}
        >
          <span>ROOKAXIS v{VERSION} · CHROME MANIFEST V3 · 100% LOCAL EXECUTION</span>
          <span>STOCKFISH 19 &amp; LEELA CHESS ZERO DISTRIBUTED UNDER GPL-3.0</span>
        </div>
      </div>
    </footer>
  );
}
