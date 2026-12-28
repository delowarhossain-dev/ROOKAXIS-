"use client";

import {
  GITHUB_ACTIONS_URL,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL
} from "@/lib/motion";
import { CopyButton, DownloadButton, GitHubLinkButton, useLiveReleaseMeta } from "./Controls";

const PACKAGE_FILES = [
  ["manifest.json", "2.9 KB · Chrome Manifest V3"],
  ["engine/cm-core.wasm", "4.62 KB · C Bitboard, SEE & MLP Kernel"],
  ["content/webgpu-mcts.js", "26.4 KB · WGSL Shader & <15ms PUCT MCTS"],
  ["content/gamification.js", "19.2 KB · 26 ECO Books & 16 Vector Awards"],
  ["engine/stockfish-19-lite-single.wasm", "1.84 MB · NNUE 64 MB 0-CPL Arbiter"],
  ["engine/lc0/lc0-engine.wasm", "38.57 MB · Lc0 v0.34 Neural MCTS (t1-256x10)"],
  ["engine/lc0/weights/maia-{1100,1500,1900}.pb.gz", "3.83 MB · Human Policy Weights"],
  ["tools/local-engine-server.js", "15.1 KB · Local PC & NVIDIA MX350 GPU Hub"]
];

const STEPS = [
  {
    num: "STEP 01",
    title: "Download & Extract ZIP",
    body: "Download the verified MV3 bundle from this page or GitHub Releases and unzip it into a permanent folder."
  },
  {
    num: "STEP 02",
    title: "Open chrome://extensions",
    body: "Paste chrome://extensions into Chrome, Brave, or Edge and toggle Developer mode on in the top-right corner."
  },
  {
    num: "STEP 03",
    title: "Click Load Unpacked",
    body: "Select the extracted ROOKAXIS folder containing manifest.json, engine binaries, and brand icons."
  },
  {
    num: "STEP 04",
    title: "Open Chess.com or Lichess",
    body: "ROOKAXIS injects its clean native HUD automatically—even on already-open game or puzzle tabs."
  }
];

const CI_WORKFLOWS = [
  {
    file: ".github/workflows/ci.yml",
    title: "24-Suite Verification Gate",
    detail: "Compiles cm-core.wasm, runs DOM runtime + 48-ply 2800 GM suites, and verifies Next.js static export."
  },
  {
    file: ".github/workflows/deploy-pages.yml",
    title: "Automated GitHub Pages Deploy",
    detail: "Packages fresh rookaxis-extension.zip + SHA-256 metadata and publishes website/out to GitHub Pages."
  },
  {
    file: ".github/workflows/release.yml",
    title: "Auto-Tagged Latest Release",
    detail: "Detects manifest.json version bumps on main and publishes versioned ZIP + SHA256SUMS.txt to GitHub Releases."
  }
];

const HOTKEYS = [
  ["Alt + U", "Unbeatable GM (3400+ · 0 CPL)"],
  ["Alt + B", "Crazy Tal Brilliance (!!)"],
  ["Alt + R", "1ms Bullet Hyper-Reflex"],
  ["Alt + D", "Automatic Dynamic Elo"],
  ["Alt + L", "Switch বাংলা / EN Coach"],
  ["Alt + C", "Stealth Hide / Show HUD"],
  ["Alt + E", "Cycle Tri-AI / Lc0 / SF19"],
  ["Alt + M", "Play Best Move Once"]
];

export default function Install() {
  const rel = useLiveReleaseMeta();

  return (
    <section id="install" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              Automated GitHub Releases &amp; 60-Second Setup · <span className="bn">ডাউনলোড ও ইনস্টল</span>
            </span>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "clamp(2rem, 4.4vw, 3.6rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.05
              }}
            >
              Verified by CI/CD. Ready to unpack in 60 seconds.
            </h2>
          </div>
          <p className="lede">
            Every push to <span className="mono">main</span> runs 24 automated verification suites, updates this GitHub
            Pages site, and publishes an immutable SHA-256 Chrome Manifest V3 release archive.
          </p>
        </div>

        {/* Vault Card */}
        <div
          style={{
            border: "1px solid rgba(183, 227, 106, 0.55)",
            background: "var(--color-canvas-raised)",
            padding: "clamp(22px, 3.6vw, 44px)"
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 24,
              paddingBottom: 28,
              borderBottom: "1px solid var(--color-border)"
            }}
          >
            <div>
              <span
                className="mono tnum"
                style={{
                  display: "inline-block",
                  padding: "4px 10px",
                  border: "1px solid rgba(183,227,106,0.45)",
                  background: "rgba(183,227,106,0.1)",
                  color: "var(--color-accent)",
                  fontSize: 10.5,
                  letterSpacing: "0.14em"
                }}
              >
                RELEASE v{rel.version} · SHA-256 VERIFIED MV3 SUITE
              </span>
              <h3 style={{ margin: "14px 0 6px", fontSize: "clamp(1.45rem, 2.5vw, 2.1rem)", fontWeight: 800 }}>
                ROOKAXIS — Complete Chrome / Brave / Edge Extension
              </h3>
              <div className="mono tnum" style={{ fontSize: 11.5, color: "var(--color-text-muted)" }}>
                {rel.sizeText} ZIP · {rel.fileCount} VERIFIED FILES · CHROME 114+ · ZERO EXTERNAL DEPENDENCIES
                {rel.sha256 ? ` · SHA-256 ${rel.sha256.slice(0, 14)}…` : ""}
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 12 }}>
              <DownloadButton size="lg" />
              <GitHubLinkButton href={GITHUB_RELEASES_URL} label={`Latest Release (v${rel.version})`} size="lg" />
              <CopyButton text="chrome://extensions" label="Copy chrome://extensions" />
            </div>
          </div>

          {/* 4 Setup Steps */}
          <div
            style={{
              marginTop: 28,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              borderTop: "1px solid var(--color-border)",
              borderLeft: "1px solid var(--color-border)"
            }}
          >
            {STEPS.map((s) => (
              <div
                key={s.num}
                style={{
                  borderRight: "1px solid var(--color-border)",
                  borderBottom: "1px solid var(--color-border)",
                  background: "rgba(10, 14, 20, 0.55)",
                  padding: 20
                }}
              >
                <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--color-accent)" }}>
                  {s.num}
                </div>
                <strong style={{ display: "block", margin: "8px 0 6px", fontSize: 15 }}>{s.title}</strong>
                <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.6 }}>
                  {s.body}
                </p>
              </div>
            ))}
          </div>

          {/* Automated GitHub CI/CD & Release Pipeline Strip */}
          <div
            style={{
              marginTop: 24,
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-surface-1)",
              padding: 20
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                paddingBottom: 14,
                marginBottom: 16,
                borderBottom: "1px solid var(--color-border)"
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: 10.5, letterSpacing: "0.14em", color: "var(--color-accent)" }}>
                  GITHUB ACTIONS CI/CD &amp; ZERO-TOUCH RELEASE PIPELINE
                </div>
                <strong style={{ fontSize: 15.5 }}>
                  Continuous Verification, GitHub Pages Hosting &amp; Auto-Published Releases
                </strong>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <GitHubLinkButton href={GITHUB_ACTIONS_URL} label="GitHub Actions CI" />
                <GitHubLinkButton href={GITHUB_REPO_URL} label="Source Repository" />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 12,
                marginBottom: 14
              }}
            >
              {CI_WORKFLOWS.map((wf) => (
                <div
                  key={wf.file}
                  style={{
                    border: "1px solid var(--color-border)",
                    background: "var(--color-canvas)",
                    padding: 14,
                    display: "grid",
                    gap: 6
                  }}
                >
                  <span className="mono" style={{ fontSize: 10.5, color: "var(--color-accent)" }}>
                    {wf.file}
                  </span>
                  <strong style={{ fontSize: 14 }}>{wf.title}</strong>
                  <p style={{ margin: 0, fontSize: 12.5, color: "var(--color-text-secondary)", lineHeight: 1.55 }}>
                    {wf.detail}
                  </p>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 14px",
                border: "1px solid var(--color-border)",
                background: "var(--color-canvas)"
              }}
            >
              <code className="mono" style={{ fontSize: 11.5, color: "var(--color-text-secondary)", overflowX: "auto" }}>
                MAINTAINER RELEASE BUMP:{" "}
                <strong style={{ color: "var(--color-accent)" }}>node tools/bump-version.mjs patch</strong> &rarr; git
                push origin main
              </code>
              <CopyButton text="node tools/bump-version.mjs patch" label="Copy Bump Cmd" />
            </div>
          </div>

          {/* Verified Package Manifest + Hotkeys Split */}
          <div
            style={{
              marginTop: 24,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 20
            }}
          >
            <div
              className="mono tnum"
              style={{
                border: "1px solid var(--color-border)",
                background: "var(--color-canvas)",
                padding: 18,
                fontSize: 11,
                display: "grid",
                gap: 9
              }}
            >
              <div
                style={{
                  color: "var(--color-accent)",
                  letterSpacing: "0.14em",
                  fontSize: 10,
                  paddingBottom: 6,
                  borderBottom: "1px solid var(--color-border)"
                }}
              >
                VERIFIED ARCHIVE MANIFEST
              </div>
              {PACKAGE_FILES.map(([file, desc]) => (
                <div key={file} style={{ display: "flex", alignItems: "center" }}>
                  <span style={{ color: "var(--color-text)" }}>{file}</span>
                  <span className="dotted-leader" />
                  <span style={{ color: "var(--color-text-muted)" }}>{desc}</span>
                </div>
              ))}
            </div>

            <div
              className="mono"
              style={{
                border: "1px solid var(--color-border)",
                background: "var(--color-canvas)",
                padding: 18,
                fontSize: 11,
                display: "grid",
                gap: 8
              }}
            >
              <div
                style={{
                  color: "var(--color-accent)",
                  letterSpacing: "0.14em",
                  fontSize: 10,
                  paddingBottom: 6,
                  borderBottom: "1px solid var(--color-border)"
                }}
              >
                IN-GAME KEYBOARD SHORTCUTS
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8 }}>
                {HOTKEYS.map(([key, action]) => (
                  <div key={key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <kbd
                      style={{
                        padding: "3px 7px",
                        border: "1px solid var(--color-border-strong)",
                        background: "var(--color-surface-1)",
                        color: "var(--color-accent)",
                        fontWeight: 700,
                        fontSize: 10.5,
                        whiteSpace: "nowrap",
                        flexShrink: 0
                      }}
                    >
                      {key}
                    </kbd>
                    <span style={{ color: "var(--color-text-secondary)", fontSize: 11 }}>{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
