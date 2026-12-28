"use client";

import { useState } from "react";

interface PassportBook {
  eco: string;
  vol: "e4" | "semi" | "d4" | "flank";
  name: string;
  line: string;
  tier: "GOLD" | "SILVER" | "BRONZE";
}

const PASSPORT_SAMPLE: PassportBook[] = [
  { eco: "C57", vol: "e4", name: "Two Knights & Fried Liver", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6", tier: "GOLD" },
  { eco: "C51", vol: "e4", name: "Evans Gambit", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4", tier: "GOLD" },
  { eco: "C65", vol: "e4", name: "Ruy Lopez: Berlin Wall", line: "1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6", tier: "SILVER" },
  { eco: "B90", vol: "semi", name: "Sicilian: Najdorf", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6", tier: "GOLD" },
  { eco: "B70", vol: "semi", name: "Sicilian: Dragon", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 g6", tier: "SILVER" },
  { eco: "C00", vol: "semi", name: "French Defense", line: "1.e4 e6 2.d4 d5", tier: "BRONZE" },
  { eco: "D06", vol: "d4", name: "Queen's Gambit", line: "1.d4 d5 2.c4", tier: "GOLD" },
  { eco: "E20", vol: "d4", name: "Nimzo-Indian Defense", line: "1.d4 Nf6 2.c4 e6 3.Nc3 Bb4", tier: "SILVER" },
  { eco: "E60", vol: "d4", name: "King's Indian Defense", line: "1.d4 Nf6 2.c4 g6 3.Nc3 Bg7", tier: "GOLD" },
  { eco: "A10", vol: "flank", name: "English Opening", line: "1.c4 e5", tier: "SILVER" },
  { eco: "A04", vol: "flank", name: "Reti & Hypermodern", line: "1.Nf3 d5 2.g3", tier: "BRONZE" }
];

export default function Modules() {
  const [vol, setVol] = useState<"all" | "e4" | "semi" | "d4" | "flank">("all");
  const books = vol === "all" ? PASSPORT_SAMPLE.slice(0, 6) : PASSPORT_SAMPLE.filter((b) => b.vol === vol);

  return (
    <section id="passport" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              005 // RL, SYZYGY, DYNAMIC ELO &amp; PASSPORT · <span className="bn">নেক্সট-জেন মডিউল</span>
            </span>
            <h2 className="display h2" style={{ marginTop: 10 }}>
              PERSISTENT MEMORY. EXACT ENDGAMES.
            </h2>
          </div>
          <p className="lede">
            Every module from your Next-Gen Upgrade Matrix—TD(λ) Reinforcement Learning, Dynamic Elo Peer Scaling,
            7-piece Syzygy Tablebases, and a 26-volume ECO Opening Book Passport—runs natively inside ROOKAXIS.
          </p>
        </div>

        {/* Asymmetric Bento Top Row: RL + Dynamic Elo + Syzygy */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: 18,
            marginBottom: 24
          }}
        >
          {/* Card A: Persistent Cross-Game RL */}
          <article
            style={{
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16
            }}
          >
            <div>
              <span className="micro" style={{ color: "var(--color-accent)" }}>
                CONTENT/RL-ELO.JS // TD(λ) BANDIT
              </span>
              <h3 style={{ margin: "10px 0 8px", fontSize: 20, fontWeight: 800 }}>
                Persistent Cross-Game Reinforcement Learning
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.65 }}>
                Tracks move centipawn quality, time pressure, and game outcomes across sessions in{" "}
                <span className="mono">chrome.storage.local</span>, updating contextual Q-values (verified{" "}
                <span className="mono">Q[crazy-tal]=0.732</span> in 48-ply stress tests).
              </p>
            </div>
            <svg viewBox="0 0 300 72" style={{ width: "100%", border: "1px solid var(--color-border)", background: "var(--color-canvas)", padding: 6 }} aria-hidden="true">
              <polyline
                fill="none"
                stroke="#B7E36A"
                strokeWidth="2.2"
                points="10,58 48,50 86,53 124,39 162,33 200,26 242,19 290,14"
              />
              <text x="14" y="18" fill="#B7E36A" fontSize="9.5" fontFamily="monospace">
                TD(λ) POLICY Q-CONVERGENCE → 0.732
              </text>
            </svg>
          </article>

          {/* Card B: Automatic Dynamic Elo Scaling */}
          <article
            style={{
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16
            }}
          >
            <div>
              <span className="micro" style={{ color: "var(--color-accent)" }}>
                ALT + D // LIVE RATING CALIBRATION
              </span>
              <h3 style={{ margin: "10px 0 8px", fontSize: 20, fontWeight: 800 }}>
                Automatic Dynamic Elo Peer Scaling
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.65 }}>
                Reads your opponent&apos;s live rating on Chess.com or Lichess and blends Maia 1100/1500/1900 human priors
                with Stockfish <span className="mono">UCI_Elo</span> to maintain a natural{" "}
                <strong>Opponent Elo + Competitive Edge</strong> profile.
              </p>
            </div>
            <div className="mono tnum" style={{ borderTop: "1px solid var(--color-border)", paddingTop: 12, fontSize: 11, display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--color-text-muted)" }}>TARGET BAND</span>
              <strong style={{ color: "var(--color-accent)" }}>OPPONENT ELO + 85</strong>
            </div>
          </article>

          {/* Card C: 7-Piece Syzygy Tablebases */}
          <article
            style={{
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16
            }}
          >
            <div>
              <span className="micro" style={{ color: "var(--color-accent)" }}>
                &le; 7 PIECES // EXACT WDL50 &amp; DTZ50
              </span>
              <h3 style={{ margin: "10px 0 8px", fontSize: 20, fontWeight: 800 }}>
                7-Piece Syzygy Endgame Tablebase Solver
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.65 }}>
                Automatically switches to exact 7-piece Syzygy WDL/DTZ tablebase probing plus an offline endgame solver
                the instant board material drops to 7 or fewer pieces—guaranteeing mathematical perfection.
              </p>
            </div>
            <div className="mono tnum" style={{ borderTop: "1px solid var(--color-border)", paddingTop: 12, fontSize: 11, display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--color-text-muted)" }}>ENDGAME ACCURACY</span>
              <strong style={{ color: "var(--color-accent)" }}>100% EXACT DTZ</strong>
            </div>
          </article>
        </div>

        {/* Interactive Opening Book Passport Explorer (26 ECO Volumes + 16 Vector Awards) */}
        <div
          style={{
            border: "1px solid var(--color-border-strong)",
            background: "var(--color-canvas-raised)",
            padding: "clamp(18px, 3vw, 32px)",
            marginBottom: 28
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 14, marginBottom: 20 }}>
            <div>
              <span className="micro" style={{ color: "var(--color-accent)" }}>
                CONTENT/GAMIFICATION.JS // 26 ECO BOOKS · 16 VECTOR AWARDS
              </span>
              <h3 style={{ margin: "6px 0 0", fontSize: 22, fontWeight: 800 }}>
                Opening Book Passport (Bronze → Silver → Gold)
              </h3>
            </div>
            <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(
                [
                  ["all", "ALL VOLUMES"],
                  ["e4", "1.e4 OPEN"],
                  ["semi", "SEMI-OPEN"],
                  ["d4", "1.d4 SYSTEMS"],
                  ["flank", "FLANK"]
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVol(id)}
                  style={{
                    minHeight: 38,
                    padding: "0 12px",
                    border: "1px solid",
                    borderColor: vol === id ? "var(--color-accent)" : "var(--color-border-strong)",
                    background: vol === id ? "rgba(183,227,106,0.14)" : "var(--color-surface-1)",
                    color: vol === id ? "var(--color-accent)" : "var(--color-text-muted)",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: 12
            }}
          >
            {books.map((b) => (
              <div
                key={b.eco}
                style={{
                  border: "1px solid var(--color-border)",
                  background: "var(--color-surface-1)",
                  padding: "14px 16px",
                  display: "grid",
                  gap: 6
                }}
              >
                <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
                  <span style={{ color: "var(--color-accent)", fontWeight: 700 }}>ECO {b.eco}</span>
                  <span
                    style={{
                      padding: "1px 6px",
                      border: "1px solid var(--color-border-strong)",
                      color: b.tier === "GOLD" ? "var(--color-accent)" : "var(--color-text-secondary)"
                    }}
                  >
                    {b.tier}
                  </span>
                </div>
                <strong style={{ fontSize: 15 }}>{b.name}</strong>
                <span className="mono" style={{ fontSize: 11.5, color: "var(--color-text-muted)" }}>
                  {b.line}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Official ROOKAXIS Brand & Interface Asset Showcase (Local Verified Assets Only) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 18
          }}
        >
          <figure
            style={{
              margin: 0,
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              overflow: "hidden"
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/rookaxis-brand-board.png"
              alt="ROOKAXIS sculpted knight identity, design tokens, and NVIDIA MX350 engine interface board"
              width={1600}
              height={1096}
              style={{ width: "100%", height: "auto" }}
            />
            <figcaption className="mono" style={{ padding: "12px 16px", fontSize: 10.5, color: "var(--color-text-muted)", borderTop: "1px solid var(--color-border)" }}>
              FIG 01 // ROOKAXIS SCULPTED IDENTITY, PALETTE TOKENS &amp; NVIDIA MX350 DESK
            </figcaption>
          </figure>

          <figure
            style={{
              margin: 0,
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/promo-marquee-1400x560.png"
              alt="ROOKAXIS Precision Chess Intelligence marquee banner"
              width={1400}
              height={560}
              style={{ width: "100%", height: "auto", margin: "auto 0" }}
            />
            <figcaption className="mono" style={{ padding: "12px 16px", fontSize: 10.5, color: "var(--color-text-muted)", borderTop: "1px solid var(--color-border)" }}>
              FIG 02 // ROOKAXIS PRECISION CHESS INTELLIGENCE · MULTI-PV + SF19 + LC0 + SYZYGY
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
