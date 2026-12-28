"use client";

import { useMemo, useState } from "react";
import { withBasePath } from "@/lib/motion";

interface PassportBook {
  eco: string;
  vol: "e4" | "semi" | "d4" | "flank";
  name: string;
  line: string;
  tier: "GOLD" | "SILVER" | "BRONZE";
}

// Complete 26-Book ECO Opening Passport matching `content/gamification.js` verbatim
const PASSPORT_CATALOG: PassportBook[] = [
  // Volume 1: Open Games (1.e4 e5) — 9 Books
  { eco: "C50", vol: "e4", name: "Italian Game", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4", tier: "GOLD" },
  { eco: "C51", vol: "e4", name: "Evans Gambit", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4", tier: "GOLD" },
  { eco: "C55", vol: "e4", name: "Two Knights & Fried Liver", line: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6", tier: "GOLD" },
  { eco: "C60", vol: "e4", name: "Ruy Lopez (Spanish)", line: "1.e4 e5 2.Nf3 Nc6 3.Bb5", tier: "GOLD" },
  { eco: "C65", vol: "e4", name: "Ruy Lopez: Berlin Wall", line: "1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6", tier: "SILVER" },
  { eco: "C44", vol: "e4", name: "Scotch Game", line: "1.e4 e5 2.Nf3 Nc6 3.d4", tier: "SILVER" },
  { eco: "C30", vol: "e4", name: "King's Gambit", line: "1.e4 e5 2.f4", tier: "GOLD" },
  { eco: "C42", vol: "e4", name: "Petrov's Defense", line: "1.e4 e5 2.Nf3 Nf6", tier: "BRONZE" },
  { eco: "C25", vol: "e4", name: "Vienna & Bishop's Opening", line: "1.e4 e5 2.Nc3", tier: "SILVER" },

  // Volume 2: Semi-Open Fighting Defenses (1.e4) — 8 Books
  { eco: "B20", vol: "semi", name: "Sicilian Defense", line: "1.e4 c5 2.Nf3", tier: "GOLD" },
  { eco: "B90", vol: "semi", name: "Sicilian: Najdorf", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6", tier: "GOLD" },
  { eco: "B70", vol: "semi", name: "Sicilian: Dragon & Sveshnikov", line: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 g6", tier: "GOLD" },
  { eco: "B22", vol: "semi", name: "Sicilian: Alapin & Morra", line: "1.e4 c5 2.c3", tier: "SILVER" },
  { eco: "C00", vol: "semi", name: "French Defense", line: "1.e4 e6 2.d4 d5", tier: "SILVER" },
  { eco: "B10", vol: "semi", name: "Caro-Kann Defense", line: "1.e4 c6 2.d4 d5", tier: "GOLD" },
  { eco: "B01", vol: "semi", name: "Scandinavian & Alekhine", line: "1.e4 d5", tier: "BRONZE" },
  { eco: "B07", vol: "semi", name: "Pirc & Modern Defense", line: "1.e4 d6 2.d4 Nf6 3.Nc3 g6", tier: "BRONZE" },

  // Volume 3: Queen's Pawn & Indian Systems (1.d4) — 7 Books
  { eco: "D06", vol: "d4", name: "Queen's Gambit", line: "1.d4 d5 2.c4", tier: "GOLD" },
  { eco: "D10", vol: "d4", name: "Slav & Semi-Slav", line: "1.d4 d5 2.c4 c6", tier: "SILVER" },
  { eco: "D02", vol: "d4", name: "London & Trompowsky", line: "1.d4 d5 2.Nf3 Nf6 3.Bf4", tier: "GOLD" },
  { eco: "E00", vol: "d4", name: "Catalan & Queen's Indian", line: "1.d4 Nf6 2.c4 e6 3.g3", tier: "GOLD" },
  { eco: "E20", vol: "d4", name: "Nimzo-Indian Defense", line: "1.d4 Nf6 2.c4 e6 3.Nc3 Bb4", tier: "SILVER" },
  { eco: "E60", vol: "d4", name: "King's Indian & Benoni", line: "1.d4 Nf6 2.c4 g6 3.Nc3 Bg7", tier: "GOLD" },
  { eco: "D80", vol: "d4", name: "Grunfeld Defense", line: "1.d4 Nf6 2.c4 g6 3.Nc3 d5", tier: "SILVER" },

  // Volume 4: Flank & Hypermodern — 2 Books
  { eco: "A10", vol: "flank", name: "English Opening", line: "1.c4 e5", tier: "SILVER" },
  { eco: "A04", vol: "flank", name: "Reti, KIA & Hypermodern", line: "1.Nf3 d5 2.g3", tier: "BRONZE" }
];

interface MasteryAward {
  id: string;
  icon:
    | "spark"
    | "bolt"
    | "flame"
    | "target"
    | "diamond"
    | "knight"
    | "crosshair"
    | "rook"
    | "crown"
    | "star"
    | "book"
    | "library"
    | "shield"
    | "compass"
    | "medal"
    | "trophy";
  title: string;
  desc: string;
  xp: number;
}

// Complete 16 Unlockable Vector Mastery Awards matching `content/gamification.js` (zero emojis!)
const AWARDS_CATALOG: MasteryAward[] = [
  { id: "first-puzzle", icon: "spark", title: "Tactical Initiate", desc: "Solve or complete your first tactical puzzle", xp: 40 },
  { id: "puzzle-streak-5", icon: "bolt", title: "Sharp-Shooter V", desc: "Reach a 5-puzzle solving streak", xp: 75 },
  { id: "puzzle-streak-15", icon: "flame", title: "GM Tactician XV", desc: "Reach a 15-puzzle solving streak", xp: 160 },
  { id: "puzzle-25", icon: "target", title: "Puzzle Centurion", desc: "Solve 25 rated tactical puzzles", xp: 200 },
  { id: "brilliant-sac", icon: "diamond", title: "Tal's Spark (!!)", desc: "Execute or solve a sound Brilliant Sacrifice (!!)", xp: 90 },
  { id: "royal-fork", icon: "knight", title: "Knight's Trident", desc: "Uncover a tactical Fork combination", xp: 50 },
  { id: "pin-master", icon: "crosshair", title: "X-Ray Skewer", desc: "Uncover a Pin, Skewer, or Discovered Attack", xp: 50 },
  { id: "back-rank", icon: "rook", title: "Corridor Assassin", desc: "Spot a decisive Back-Rank tactical strike", xp: 65 },
  { id: "king-hunter", icon: "crown", title: "King-Ring Storm", desc: "Deliver a forced checkmate or King-Ring hit", xp: 70 },
  { id: "underpromo", icon: "star", title: "Underpromotion Virtuoso", desc: "Find a winning Knight/Rook/Bishop underpromotion (=N!)", xp: 125 },
  { id: "book-explorer-5", icon: "book", title: "Opening Collector", desc: "Unlock 5 distinct Opening Books in Passport", xp: 80 },
  { id: "book-scholar-12", icon: "library", title: "ECO Encyclopedist", desc: "Unlock 12 Opening Books across Passport volumes", xp: 150 },
  { id: "sicilian-spec", icon: "shield", title: "Sicilian Specialist", desc: "Unlock 3 Sicilian Defense Opening Books", xp: 100 },
  { id: "endgame-surgeon", icon: "compass", title: "Syzygy Surgeon", desc: "Master a <=7-piece Syzygy Tablebase endgame", xp: 85 },
  { id: "precision-95", icon: "medal", title: "Zero-Blunder Immortal", desc: "Finish a game with >=95% accuracy & 0 blunders", xp: 140 },
  { id: "veteran-10", icon: "trophy", title: "Arena Laureate", desc: "Complete 10 full analyzed games", xp: 160 }
];

function AwardSvg({ icon }: { icon: MasteryAward["icon"] }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icon === "spark" || icon === "diamond" ? <polygon points="12 2 22 12 12 22 2 12 12 2" /> : null}
      {icon === "bolt" ? <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> : null}
      {icon === "flame" ? <path d="M12 2c2 4 6 6.5 6 12a6 6 0 1 1-12 0c0-3.5 2-6.5 4-8.5 0 2.5 2 3.5 2-3.5z" /> : null}
      {icon === "target" || icon === "crosshair" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </>
      ) : null}
      {icon === "knight" ? <path d="M19 21H7l2-7-3-2 3-7 5-2 3 3-2 4 4 3v8z" /> : null}
      {icon === "rook" ? <path d="M6 21h12v-3H6v3zM7 18l1-9h8l1 9M6 9V4h3v2h2V4h2v2h2V4h3v5H6z" /> : null}
      {icon === "crown" ? <polygon points="3 18 5 7 9.5 12 12 6 14.5 12 19 7 21 18 3 18" /> : null}
      {icon === "star" ? <polygon points="12 2 15 9 22 9.5 17 14.5 18.5 21.5 12 17.8 5.5 21.5 7 14.5 2 9.5 9 9 12 2" /> : null}
      {icon === "book" || icon === "library" ? (
        <>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </>
      ) : null}
      {icon === "shield" ? <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /> : null}
      {icon === "compass" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </>
      ) : null}
      {icon === "medal" || icon === "trophy" ? (
        <>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
        </>
      ) : null}
    </svg>
  );
}

export default function Modules() {
  const [vaultView, setVaultView] = useState<"books" | "awards">("books");
  const [vol, setVol] = useState<"all" | "e4" | "semi" | "d4" | "flank">("all");
  const [query, setQuery] = useState("");
  const [copiedEco, setCopiedEco] = useState<string | null>(null);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PASSPORT_CATALOG.filter((b) => {
      if (vol !== "all" && b.vol !== vol) return false;
      if (!q) return true;
      return (
        b.eco.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.line.toLowerCase().includes(q)
      );
    });
  }, [vol, query]);

  async function copyLine(eco: string, line: string) {
    try {
      await navigator.clipboard.writeText(line);
      setCopiedEco(eco);
      window.setTimeout(() => setCopiedEco((cur) => (cur === eco ? null : cur)), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <section id="passport" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              Persistent RL, 7-Piece Syzygy &amp; Mastery Vault · <span className="bn">নেক্সট-জেন মডিউল</span>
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
              Persistent memory, exact endgames, and 26 ECO opening books.
            </h2>
          </div>
          <p className="lede">
            TD(λ) Reinforcement Learning, Dynamic Elo Peer Scaling, 7-piece Syzygy Tablebases, all 26 ECO Opening
            Passport books, and 16 vector mastery trophies live inside local storage across sessions.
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
            <svg
              viewBox="0 0 300 72"
              style={{ width: "100%", border: "1px solid var(--color-border)", background: "var(--color-canvas)", padding: 6 }}
              aria-hidden="true"
            >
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
            <div
              className="mono tnum"
              style={{
                borderTop: "1px solid var(--color-border)",
                paddingTop: 12,
                fontSize: 11,
                display: "flex",
                justifyContent: "space-between"
              }}
            >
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
                7-Piece Syzygy Endgame Tablebase Guard
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.65 }}>
                Probes exact 7-piece Syzygy WDL50/DTZ50 tablebases when board material drops to 7 or fewer pieces—with a
                strict <span className="mono">syzygy-7p</span> guard that never lets 1-ply heuristics override 18-ply
                Stockfish 19 NNUE.
              </p>
            </div>
            <div
              className="mono tnum"
              style={{
                borderTop: "1px solid var(--color-border)",
                paddingTop: 12,
                fontSize: 11,
                display: "flex",
                justifyContent: "space-between"
              }}
            >
              <span style={{ color: "var(--color-text-muted)" }}>ENDGAME ACCURACY</span>
              <strong style={{ color: "var(--color-accent)" }}>100% EXACT DTZ</strong>
            </div>
          </article>
        </div>

        {/* Interactive 26-Book Opening Passport & 16-Trophy Vector Awards Vault */}
        <div
          style={{
            border: "1px solid var(--color-border-strong)",
            background: "var(--color-canvas-raised)",
            padding: "clamp(18px, 3vw, 32px)",
            marginBottom: 28
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
              paddingBottom: 18,
              marginBottom: 20,
              borderBottom: "1px solid var(--color-border)"
            }}
          >
            <div>
              <span className="micro" style={{ color: "var(--color-accent)" }}>
                CONTENT/GAMIFICATION.JS // 6 RANKS · 26 ECO BOOKS · 16 VECTOR AWARDS
              </span>
              <h3 style={{ margin: "6px 0 0", fontSize: 22, fontWeight: 800 }}>
                Interactive Opening Passport &amp; Mastery Trophy Vault
              </h3>
            </div>

            <div className="mono" role="tablist" aria-label="Mastery vault views" style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                role="tab"
                aria-selected={vaultView === "books"}
                onClick={() => setVaultView("books")}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  padding: "0 16px",
                  border: "1px solid",
                  borderColor: vaultView === "books" ? "var(--color-accent)" : "var(--color-border-strong)",
                  background: vaultView === "books" ? "var(--color-accent)" : "var(--color-surface-1)",
                  color: vaultView === "books" ? "var(--color-on-accent)" : "var(--color-text)",
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: "pointer"
                }}
              >
                26 Opening Books
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={vaultView === "awards"}
                onClick={() => setVaultView("awards")}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  padding: "0 16px",
                  border: "1px solid",
                  borderColor: vaultView === "awards" ? "var(--color-accent)" : "var(--color-border-strong)",
                  background: vaultView === "awards" ? "var(--color-accent)" : "var(--color-surface-1)",
                  color: vaultView === "awards" ? "var(--color-on-accent)" : "var(--color-text)",
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: "pointer"
                }}
              >
                16 Vector Awards
              </button>
            </div>
          </div>

          {vaultView === "books" ? (
            <>
              {/* Filter & Search Bar */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 18
                }}
              >
                <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {(
                    [
                      ["all", "All (26)"],
                      ["e4", "1.e4 Open (9)"],
                      ["semi", "Semi-Open (8)"],
                      ["d4", "1.d4 Systems (7)"],
                      ["flank", "Flank (2)"]
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVol(id)}
                      style={{
                        minHeight: 44,
                        minWidth: 44,
                        padding: "0 14px",
                        border: "1px solid",
                        borderColor: vol === id ? "var(--color-accent)" : "var(--color-border-strong)",
                        background: vol === id ? "rgba(183,227,106,0.14)" : "var(--color-surface-1)",
                        color: vol === id ? "var(--color-accent)" : "var(--color-text-secondary)",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer"
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label style={{ display: "flex", alignItems: "center", minWidth: 230, flex: "0 1 300px" }}>
                  <span className="sr-only">Filter opening books by ECO code or name</span>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter ECO, Najdorf, Gambit..."
                    className="mono"
                    style={{
                      width: "100%",
                      minHeight: 44,
                      padding: "0 14px",
                      border: "1px solid var(--color-border-strong)",
                      background: "var(--color-canvas)",
                      color: "var(--color-text)",
                      fontSize: 12
                    }}
                  />
                </label>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(255px, 1fr))",
                  gap: 12
                }}
              >
                {filteredBooks.map((b) => (
                  <div
                    key={b.eco}
                    style={{
                      border: "1px solid var(--color-border)",
                      background: "var(--color-surface-1)",
                      padding: "14px 16px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 10
                    }}
                  >
                    <div style={{ display: "grid", gap: 6 }}>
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

                    <button
                      type="button"
                      onClick={() => copyLine(b.eco, b.line)}
                      className="mono"
                      style={{
                        minHeight: 44,
                        padding: "0 12px",
                        border: "1px solid var(--color-border-strong)",
                        background: "var(--color-canvas)",
                        color: copiedEco === b.eco ? "var(--color-accent)" : "var(--color-text-secondary)",
                        fontSize: 11,
                        fontWeight: 700,
                        textAlign: "left",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        cursor: "pointer"
                      }}
                    >
                      <span>{copiedEco === b.eco ? "Copied Study Line" : "Copy Opening Line"}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                gap: 12
              }}
            >
              {AWARDS_CATALOG.map((aw) => (
                <div
                  key={aw.id}
                  style={{
                    border: "1px solid var(--color-border)",
                    background: "var(--color-surface-1)",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      border: "1px solid rgba(183, 227, 106, 0.45)",
                      background: "rgba(183, 227, 106, 0.1)",
                      color: "var(--color-accent)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0
                    }}
                  >
                    <AwardSvg icon={aw.icon} />
                  </div>
                  <div style={{ display: "grid", gap: 4, flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{aw.title}</strong>
                      <span className="mono tnum" style={{ fontSize: 10.5, color: "var(--color-accent)", fontWeight: 700 }}>
                        +{aw.xp} XP
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
                      {aw.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Official ROOKAXIS Brand & Interface Asset Showcase (Local BasePath-Verified Assets Only) */}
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
              src={withBasePath("/brand/rookaxis-brand-board.png")}
              alt="ROOKAXIS sculpted knight identity, design tokens, and NVIDIA MX350 engine interface board"
              width={1600}
              height={1096}
              style={{ width: "100%", height: "auto" }}
            />
            <figcaption
              className="mono"
              style={{
                padding: "12px 16px",
                fontSize: 10.5,
                color: "var(--color-text-muted)",
                borderTop: "1px solid var(--color-border)"
              }}
            >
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
              src={withBasePath("/brand/promo-marquee-1400x560.png")}
              alt="ROOKAXIS Precision Chess Intelligence marquee banner"
              width={1400}
              height={560}
              style={{ width: "100%", height: "auto", margin: "auto 0" }}
            />
            <figcaption
              className="mono"
              style={{
                padding: "12px 16px",
                fontSize: 10.5,
                color: "var(--color-text-muted)",
                borderTop: "1px solid var(--color-border)"
              }}
            >
              FIG 02 // ROOKAXIS PRECISION CHESS INTELLIGENCE · MULTI-PV + SF19 + LC0 + SYZYGY
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
