"use client";

import { useState } from "react";
import { withBasePath } from "@/lib/motion";

type StudioPreviewTab = "engine" | "tactics" | "passport" | "style";

interface ThemePreset {
  id: string;
  label: string;
  surface: string;
  card: string;
  border: string;
  accent: string;
  onAccent: string;
  text: string;
  muted: string;
}

const THEME_PRESETS: ThemePreset[] = [
  {
    id: "graphite",
    label: "ROOKAXIS Ink Graphite",
    surface: "#161F29",
    card: "#101720",
    border: "rgba(135, 148, 155, 0.34)",
    accent: "#B7E36A",
    onAccent: "#111820",
    text: "#F4F6F3",
    muted: "#87949B"
  },
  {
    id: "amber",
    label: "Cinema Gold & Amber",
    surface: "#19130E",
    card: "#100C09",
    border: "#523D2B",
    accent: "#F5C518",
    onAccent: "#0A0A0A",
    text: "#FFFFFF",
    muted: "#B8ADA0"
  },
  {
    id: "emerald",
    label: "Emerald Grandmaster",
    surface: "#0F1B16",
    card: "#08100D",
    border: "#315445",
    accent: "#34D399",
    onAccent: "#06120D",
    text: "#F0FDF4",
    muted: "#86A899"
  },
  {
    id: "arctic",
    label: "Arctic High-Contrast",
    surface: "#FFFFFF",
    card: "#EEF0F3",
    border: "#B6BCC7",
    accent: "#B45309",
    onAccent: "#FFFFFF",
    text: "#111113",
    muted: "#5B616E"
  },
  {
    id: "stealth",
    label: "Stealth Ghost Glass",
    surface: "rgba(18, 20, 24, 0.86)",
    card: "rgba(10, 12, 16, 0.82)",
    border: "rgba(255, 255, 255, 0.18)",
    accent: "#D4D4D8",
    onAccent: "#0A0A0A",
    text: "#F4F4F5",
    muted: "#9CA3AF"
  }
];

const BENCHMARK_ROWS = [
  {
    metric: "Tactical & Positional Ceiling",
    rookaxis: "~3400+ Elo (SF19 NNUE 64 MB · 0-CPL Strict Lock)",
    bots: "2800 (Hikaru Bot) – 2882 (Magnus Bot)",
    typical: "~2300–2650 Elo (Shallow MultiPV 4 / Cloud Lag)"
  },
  {
    metric: "First-Think Latency (Wave-1)",
    rookaxis: "8.5 ms PUCT MCTS + 11.8 µs C/WASM SEE",
    bots: "Server-side fixed delay",
    typical: "450–1,800 ms UI main-thread freeze"
  },
  {
    metric: "Underpromotion & Multi-Move Puzzles",
    rookaxis: "Depth 19+ auto-boost + clickable SOLUTION (=N!)",
    bots: "N/A",
    typical: "Fails on custom mid-game FENs & knight promotions"
  },
  {
    metric: "Endgame Conversion (<= 7 Pieces)",
    rookaxis: "Exact 7-Piece Syzygy WDL50/DTZ50 Guard",
    bots: "Heuristic endgame eval",
    typical: "No tablebase validation"
  },
  {
    metric: "Browser Tab Memory & Stability",
    rookaxis: "~68 MB warm RAM · 0 console/WebGPU errors",
    bots: "N/A",
    typical: "400+ MB worker respawn OOM / context crashes"
  },
  {
    metric: "Mastery & Opening Progression",
    rookaxis: "26 ECO Passport Books + 16 Vector Awards + TD(λ) RL",
    bots: "Platform-locked",
    typical: "Stateless single-game overlay"
  }
];

export default function TacticalGauntlet() {
  const [studioTab, setStudioTab] = useState<StudioPreviewTab>("passport");
  const [themeIdx, setThemeIdx] = useState(0);
  const [shotIdx, setShotIdx] = useState<0 | 1>(0);

  const th = THEME_PRESETS[themeIdx];

  return (
    <section id="studio-showcase" className="section">
      <div className="container">
        {/* Clean Mixed-Case Editorial Header (varied layout, zero cookie-cutter 00X // template) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: 16,
            marginBottom: "clamp(32px, 5vw, 56px)"
          }}
        >
          <span className="eyebrow">4-Tab Pro Studio &amp; Empirical GM Benchmarks</span>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 20
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: "clamp(1.95rem, 4.1vw, 3.35rem)",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.08,
                maxWidth: "22ch"
              }}
            >
              Built like a native precision instrument, not a cluttered script.
            </h2>
            <p className="lede" style={{ margin: 0 }}>
              Preview all four reorganized Studio drawers, test the five live surface themes in real time, and inspect
              the 24-suite empirical verification matrix against 2800+ Grandmaster bots.
            </p>
          </div>
        </div>

        {/* Interactive 4-Tab Studio Preview + Real High-Resolution Product Frame */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            gap: 24,
            marginBottom: 40,
            alignItems: "stretch"
          }}
        >
          {/* LEFT: Live Interactive 4-Tab & 5-Theme HUD Simulator */}
          <div
            style={{
              background: th.surface,
              color: th.text,
              border: `1px solid ${th.border}`,
              borderRadius: 14,
              padding: 20,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16,
              transition: "background-color 180ms var(--ease), color 180ms var(--ease), border-color 180ms var(--ease)"
            }}
          >
            <div>
              {/* Simulated Native Extension Top Bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingBottom: 12,
                  borderBottom: `1px solid ${th.border}`,
                  marginBottom: 12
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: th.accent
                    }}
                  />
                  <strong style={{ fontSize: 13, letterSpacing: "0.08em" }}>ROOKAXIS</strong>
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      padding: "2px 6px",
                      borderRadius: 4,
                      background: th.card,
                      color: th.accent,
                      border: `1px solid ${th.border}`
                    }}
                  >
                    PUZZLE · D19
                  </span>
                </div>
                <span className="mono" style={{ fontSize: 11, color: th.muted }}>
                  Theme: {th.label.split(" ")[0]}
                </span>
              </div>

              {/* 4 Studio Tabs */}
              <div
                role="tablist"
                aria-label="Preview ROOKAXIS 4-Tab Pro Studio"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 6,
                  marginBottom: 14
                }}
              >
                {(
                  [
                    ["engine", "Engine"],
                    ["tactics", "Tactics"],
                    ["passport", "Passport"],
                    ["style", "Style"]
                  ] as const
                ).map(([id, label]) => {
                  const active = studioTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStudioTab(id)}
                      style={{
                        minHeight: 44,
                        minWidth: 44,
                        borderRadius: 7,
                        border: `1px solid ${active ? th.accent : th.border}`,
                        background: active ? th.accent : th.card,
                        color: active ? th.onAccent : th.text,
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer"
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content Preview */}
              {studioTab === "engine" ? (
                <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 10, padding: 14, display: "grid", gap: 10 }}>
                  <div className="mono" style={{ fontSize: 10.5, color: th.accent }}>
                    UNBEATABLE GM · 64 MB HASH · 0-CPL STRICT LOCK
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                    <span style={{ color: th.muted }}>Stockfish 19 NNUE</span>
                    <strong className="mono">Depth 18–20 · 402k NPS</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                    <span style={{ color: th.muted }}>Neural Co-Runners</span>
                    <strong className="mono">Lc0 v0.34 + Maia 1900</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                    <span style={{ color: th.muted }}>UCI Bound Filter</span>
                    <strong className="mono">Aspiration Fail-Safe ON</strong>
                  </div>
                </div>
              ) : null}

              {studioTab === "tactics" ? (
                <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 10, padding: 14, display: "grid", gap: 10 }}>
                  <div className="mono" style={{ fontSize: 10.5, color: th.accent }}>
                    MULTI-MOVE PUZZLE SEQUENCER &amp; SYZYGY 7-PC TB
                  </div>
                  <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 11.5 }}>
                    <span style={{ padding: "3px 8px", borderRadius: 5, border: `1px solid ${th.accent}`, color: th.accent }}>
                      #1 f8=N+!! (=N!)
                    </span>
                    <span style={{ padding: "3px 6px", color: th.muted }}>&rarr; Kh6 &rarr;</span>
                    <span style={{ padding: "3px 8px", borderRadius: 5, border: `1px solid ${th.border}` }}>
                      #2 Nxd7 (+5.60)
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: th.muted }}>
                    Automatically detects mid-game puzzle FENs on Chess.com &amp; Lichess without START_FEN replay errors.
                  </div>
                </div>
              ) : null}

              {studioTab === "passport" ? (
                <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 10, padding: 14, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13 }}>Grandmaster · Lv 12</strong>
                    <span className="mono" style={{ fontSize: 11, color: th.accent }}>
                      1,840 XP · 19/26 Books
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: th.surface, overflow: "hidden" }}>
                    <div style={{ width: "74%", height: "100%", background: th.accent }} />
                  </div>
                  <div className="mono" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 11 }}>
                    <div style={{ padding: "6px 8px", borderRadius: 6, border: `1px solid ${th.border}` }}>
                      B90 Najdorf · <strong style={{ color: th.accent }}>GOLD</strong>
                    </div>
                    <div style={{ padding: "6px 8px", borderRadius: 6, border: `1px solid ${th.border}` }}>
                      Tal&apos;s Spark !! · <strong style={{ color: th.accent }}>+90 XP</strong>
                    </div>
                  </div>
                </div>
              ) : null}

              {studioTab === "style" ? (
                <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 10, padding: 14, display: "grid", gap: 8 }}>
                  <div className="mono" style={{ fontSize: 10.5, color: th.accent }}>
                    CLICK ANY THEME BELOW TO PREVIEW LIVE SURFACE TOKENS
                  </div>
                  <div style={{ fontSize: 12, color: th.muted }}>
                    Includes Curved Knight / Neon / Classic vector arrows, docked evaluation bar, stealth hotkey (Alt+C),
                    and cognitive human clock pacing.
                  </div>
                </div>
              ) : null}
            </div>

            {/* Live Theme Switcher Bar */}
            <div>
              <div className="mono" style={{ fontSize: 10, letterSpacing: "0.12em", color: th.muted, marginBottom: 8 }}>
                LIVE HUD THEME SWITCHER
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {THEME_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setThemeIdx(idx)}
                    style={{
                      minHeight: 44,
                      minWidth: 44,
                      padding: "0 12px",
                      borderRadius: 6,
                      border: `1px solid ${themeIdx === idx ? th.accent : th.border}`,
                      background: themeIdx === idx ? th.accent : th.card,
                      color: themeIdx === idx ? th.onAccent : th.text,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer"
                    }}
                  >
                    {p.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Official High-Resolution Visual Showcase Frame */}
          <div
            style={{
              background: "var(--color-canvas-raised)",
              border: "1px solid var(--color-border-strong)",
              borderRadius: 14,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "10px 14px",
                background: "var(--color-surface-1)",
                borderBottom: "1px solid var(--color-border)"
              }}
            >
              <span className="mono" style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                VISUAL LAB CAPTURE // 1280×800
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setShotIdx(0)}
                  style={{
                    minHeight: 44,
                    minWidth: 44,
                    padding: "0 12px",
                    borderRadius: 6,
                    border: "1px solid",
                    borderColor: shotIdx === 0 ? "var(--color-accent)" : "var(--color-border-strong)",
                    background: shotIdx === 0 ? "rgba(183,227,106,0.14)" : "var(--color-canvas)",
                    color: shotIdx === 0 ? "var(--color-accent)" : "var(--color-text-secondary)",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  Analysis Desk
                </button>
                <button
                  type="button"
                  onClick={() => setShotIdx(1)}
                  style={{
                    minHeight: 44,
                    minWidth: 44,
                    padding: "0 12px",
                    borderRadius: 6,
                    border: "1px solid",
                    borderColor: shotIdx === 1 ? "var(--color-accent)" : "var(--color-border-strong)",
                    background: shotIdx === 1 ? "rgba(183,227,106,0.14)" : "var(--color-canvas)",
                    color: shotIdx === 1 ? "var(--color-accent)" : "var(--color-text-secondary)",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  Tri-AI Engine Lab
                </button>
              </div>
            </div>

            <div style={{ padding: 14, background: "var(--color-canvas)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={withBasePath(
                  shotIdx === 0
                    ? "/brand/screenshot-1-analysis-desk-1280x800.png"
                    : "/brand/screenshot-2-engine-lab-1280x800.png"
                )}
                alt={
                  shotIdx === 0
                    ? "ROOKAXIS Live Board Analysis Desk and Native HUD"
                    : "ROOKAXIS Tri-AI Engine Lab and Telemetry Drawer"
                }
                width={1280}
                height={800}
                style={{
                  width: "100%",
                  height: "auto",
                  borderRadius: 8,
                  border: "1px solid var(--color-border)"
                }}
              />
            </div>
          </div>
        </div>

        {/* Verified Head-to-Head Grandmaster Strength & Architecture Matrix */}
        <div
          style={{
            border: "1px solid var(--color-border-strong)",
            borderRadius: 14,
            background: "var(--color-canvas-raised)",
            overflow: "hidden"
          }}
        >
          <div
            style={{
              padding: "16px 20px",
              background: "var(--color-surface-1)",
              borderBottom: "1px solid var(--color-border)",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10
            }}
          >
            <strong style={{ fontSize: 15 }}>
              Empirical Verification Matrix — ROOKAXIS v4.3.1 vs. 2800+ GM Bots &amp; Legacy Overlays
            </strong>
            <span className="mono" style={{ fontSize: 11, color: "var(--color-accent)" }}>
              VERIFIED IN CI: +221 CP VS 2800 ELO BOT · 0 CPL · AVG DEPTH 16.5
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13,
                textAlign: "left",
                minWidth: 640
              }}
            >
              <thead>
                <tr
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--color-text-muted)",
                    borderBottom: "1px solid var(--color-border)"
                  }}
                >
                  <th style={{ padding: "13px 20px" }}>DIMENSION</th>
                  <th style={{ padding: "13px 20px", color: "var(--color-accent)" }}>ROOKAXIS v4.3.1 (MV3 LAB)</th>
                  <th style={{ padding: "13px 20px" }}>2800+ GM BOTS</th>
                  <th style={{ padding: "13px 20px" }}>TYPICAL BROWSER EXTENSIONS</th>
                </tr>
              </thead>
              <tbody>
                {BENCHMARK_ROWS.map((row) => (
                  <tr key={row.metric} style={{ borderBottom: "1px solid var(--color-border)" }}>
                    <td style={{ padding: "14px 20px", fontWeight: 700, color: "var(--color-text)" }}>{row.metric}</td>
                    <td
                      className="mono"
                      style={{
                        padding: "14px 20px",
                        fontSize: 12,
                        color: "var(--color-accent)",
                        background: "rgba(183, 227, 106, 0.04)"
                      }}
                    >
                      {row.rookaxis}
                    </td>
                    <td style={{ padding: "14px 20px", color: "var(--color-text-secondary)" }}>{row.bots}</td>
                    <td style={{ padding: "14px 20px", color: "var(--color-text-muted)" }}>{row.typical}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
