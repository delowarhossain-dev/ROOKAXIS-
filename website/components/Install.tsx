"use client";

import { CopyButton, DownloadButton } from "./Controls";

const PACKAGE_FILES = [
  ["manifest.json", "2.9 KB · Chrome Manifest V3"],
  ["engine/cm-core.wasm", "4.62 KB · C Bitboard, SEE & MLP Kernel"],
  ["content/webgpu-mcts.js", "19.8 KB · WGSL Shader & <15ms PUCT MCTS"],
  ["engine/stockfish-19-lite-single.wasm", "1.84 MB · NNUE Primary & Aux Trap Worker"],
  ["engine/lc0/lc0-engine.wasm", "38.57 MB · Lc0 v0.34 Neural MCTS (t1-256x10)"],
  ["engine/lc0/weights/maia-{1100,1500,1900}.pb.gz", "3.83 MB · Human Policy Weights"],
  ["tools/local-engine-server.js", "15.1 KB · Local PC & NVIDIA MX350 GPU Hub"]
];

const STEPS = [
  {
    num: "STEP 01",
    title: "Download & Extract ZIP",
    body: "Download rookaxis-v4.3-mv3-extension.zip (44.95 MB) and unzip it into a permanent folder on your laptop."
  },
  {
    num: "STEP 02",
    title: "Open chrome://extensions",
    body: "Paste chrome://extensions into Chrome, Brave, or Edge and enable Developer mode in the top-right corner."
  },
  {
    num: "STEP 03",
    title: "Click Load Unpacked",
    body: "Select the unzipped ROOKAXIS folder containing manifest.json, engine binaries, and brand icons."
  },
  {
    num: "STEP 04",
    title: "Open Chess.com or Lichess",
    body: "ROOKAXIS injects its clean native HUD automatically—even on already-open tabs. Press Alt+C anytime."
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
  return (
    <section id="install" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              007 // DOWNLOAD &amp; DEPLOY · <span className="bn">ডাউনলোড ও ইনস্টল</span>
            </span>
            <h2 className="display h2" style={{ marginTop: 10 }}>
              DEPLOY IN 60 SECONDS.
            </h2>
          </div>
          <p className="lede">
            Complete unpacked Chrome Manifest V3 bundle with every WebAssembly engine, Maia neural network, brand icon,
            and the optional Local PC GPU Hub pre-verified inside.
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
                className="mono"
                style={{
                  display: "inline-block",
                  padding: "4px 10px",
                  border: "1px solid rgba(183,227,106,0.45)",
                  background: "rgba(183,227,106,0.1)",
                  color: "var(--color-accent)",
                  fontSize: 10.5,
                  letterSpacing: "0.15em"
                }}
              >
                RELEASE v4.3.0 · SHA-256 VERIFIED MV3 SUITE
              </span>
              <h3 style={{ margin: "14px 0 6px", fontSize: "clamp(1.45rem, 2.5vw, 2.1rem)", fontWeight: 800 }}>
                ROOKAXIS — Complete Chrome / Brave / Edge Extension
              </h3>
              <div className="mono tnum" style={{ fontSize: 11.5, color: "var(--color-text-muted)" }}>
                44.95 MB ZIP · 58 VERIFIED FILES · CHROME 114+ · ZERO EXTERNAL DEPENDENCIES
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 12 }}>
              <DownloadButton size="lg" />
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
              <div style={{ color: "var(--color-accent)", letterSpacing: "0.14em", fontSize: 10, paddingBottom: 6, borderBottom: "1px solid var(--color-border)" }}>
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
              <div style={{ color: "var(--color-accent)", letterSpacing: "0.14em", fontSize: 10, paddingBottom: 6, borderBottom: "1px solid var(--color-border)" }}>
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
