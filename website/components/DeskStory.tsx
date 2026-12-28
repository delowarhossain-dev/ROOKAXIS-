"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FILES, GLYPHS, isWhitePiece, parseRowsToGrid } from "@/lib/chess";
import styles from "./DeskStory.module.css";

interface StoryChapter {
  step: string;
  badge: string;
  title: string;
  summary: string;
  hwBadge: string;
  heroMove: string;
  waveTag: string;
  score: string;
  wdl: [number, number, number];
  rows: string[];
  arrow: { fr: number; fc: number; tr: number; tc: number; label: string };
  altArrow?: { fr: number; fc: number; tr: number; tc: number };
  coachEn: string;
  coachBn: string;
  telemetry: [string, string][];
}

const CHAPTERS: StoryChapter[] = [
  {
    step: "CHAPTER 01 // <15MS WAVE-1",
    badge: "WEBGPU + SIMD PUCT MCTS",
    title: "Instant First-Think before heavy workers even finish waking.",
    summary:
      "The moment a move lands on Chess.com or Lichess, ROOKAXIS runs a WGSL WebGPU compute shader (with instant C/WASM SIMD fallback) and a fast PUCT Monte Carlo Tree Search—delivering a sub-15ms Wave-1 tactical vector with zero UI freeze.",
    hwBadge: "WEBGPU FP16",
    heroMove: "Nf3",
    waveTag: "Wave-1 · 5.4ms",
    score: "+0.34",
    wdl: [42, 49, 9],
    rows: ["r1bqkbnr", "pppp1ppp", "2n5", "4p3", "2B1P3", "5N2", "PPPP1PPP", "RNBQK2R"],
    arrow: { fr: 7, fc: 6, tr: 5, tc: 5, label: "5.4ms" },
    altArrow: { fr: 6, fc: 3, tr: 5, tc: 3 },
    coachEn: "Wave-1 PUCT MCTS locks Nf3 in 5.4ms—developing with tempo against e5 while preparing castling.",
    coachBn: "Wave-1 PUCT MCTS মাত্র 5.4ms-এ Nf3 সিলেক্ট করেছে—টেম্পোসহ e5 পনের ওপর সরাসরি চাপ সৃষ্টি করছে।",
    telemetry: [
      ["WAVE-1 LATENCY", "5.4 MS"],
      ["PUCT SIMULATIONS", "256 NODES"],
      ["UI FRAME DROP", "0.0 MS"]
    ]
  },
  {
    step: "CHAPTER 02 // TRI-AI CONSENSUS",
    badge: "STOCKFISH 19 + LC0 + MAIA",
    title: "Three distinct chess minds fused inside an isolated MV3 Offscreen host.",
    summary:
      "Stockfish 19 NNUE calculates 18+ plies of razor-sharp tactics while Leela Chess Zero v0.34 (t1-256x10) and Maia 1900 evaluate long-term positional squeeze and human move likelihoods in parallel COOP/COEP SharedArrayBuffer workers.",
    hwBadge: "TRI-AI COOP/COEP",
    heroMove: "d4!",
    waveTag: "Tri-AI Consensus",
    score: "+0.88",
    wdl: [58, 35, 7],
    rows: ["r1bqk2r", "pppp1ppp", "2n2n2", "2b1p3", "2B1P3", "2P2N2", "PP1P1PPP", "RNBQK2R"],
    arrow: { fr: 6, fc: 3, tr: 4, tc: 3, label: "SF19=LC0" },
    altArrow: { fr: 7, fc: 4, tr: 7, tc: 6 },
    coachEn: "Full Tri-AI consensus: Stockfish 19 (+0.88 D18), Lc0 MCTS (64% visits), and Maia 1900 all converge on d4!.",
    coachBn: "পূর্ণ Tri-AI কনসেনসাস: Stockfish 19, Lc0 MCTS এবং Maia 1900 তিনটি ইঞ্জিনই একযোগে d4! চালে একমত হয়েছে।",
    telemetry: [
      ["SF19 NNUE DEPTH", "18 / 26 SEL"],
      ["LC0 VISIT SHARE", "64.2%"],
      ["MAIA HUMAN PRIOR", "59.8%"]
    ]
  },
  {
    step: "CHAPTER 03 // CRAZY TAL !! & TRAP CLIFFS",
    badge: "CM-CORE.WASM + AUX WORKER",
    title: "Finds sound sacrifices and 2-ply human refutation cliffs.",
    summary:
      "cm-core.wasm runs Static Exchange Evaluation (cm_see <= -95 cp) in 0.08ms to detect sound Mikhail Tal sacrifices (!!), while a dedicated secondary Stockfish auxiliary worker probes 2-ply opponent replies for +2.00+ refutation cliffs (!?).",
    hwBadge: "TAL BRILLIANCE !!",
    heroMove: "Ng5!!",
    waveTag: "Cliff +2.35 cp",
    score: "+2.45",
    wdl: [79, 15, 6],
    rows: ["r1bq1rk1", "ppp2ppp", "2n2n2", "3p4", "1b1P4", "2N1PN2", "PPQ2PPP", "R1B1KB1R"],
    arrow: { fr: 5, fc: 5, tr: 3, tc: 6, label: "!!" },
    altArrow: { fr: 6, fc: 2, tr: 1, tc: 7 },
    coachEn: "Ng5!! sacrifices material on the king-ring (SEE -110 cp) while creating an unstoppable h7 mating net.",
    coachBn: "Ng5!! কিং-রিংয়ে দুর্দান্ত স্যাক্রিফাইস (SEE -110 cp) তৈরি করেছে—প্রতিপক্ষ ভুল করলেই h7-এ অপ্রতিরোধ্য মেটিং অ্যাটাক!",
    telemetry: [
      ["CM_SEE SACRIFICE", "-110 CP SOUND"],
      ["2-PLY TRAP CLIFF", "+2.35 CP"],
      ["MOTIF BITMASK", "KING_RING | SAC"]
    ]
  },
  {
    step: "CHAPTER 04 // 7-PIECE SYZYGY & PASSPORT",
    badge: "EXACT ENDGAME + TD(λ) RL",
    title: "Mathematical endgame perfection and persistent cross-game mastery.",
    summary:
      "With 7 or fewer pieces on the board, ROOKAXIS locks onto exact Syzygy WDL50/DTZ50 tablebases for zero-blunder conversion, updates persistent TD(λ) Reinforcement Learning weights after every game, and stamps your 26-volume ECO Opening Passport.",
    hwBadge: "SYZYGY DTZ LOCK",
    heroMove: "Rd7!",
    waveTag: "Syzygy TB Win",
    score: "DTZ 18",
    wdl: [97, 3, 0],
    rows: ["8", "5pk1", "6p1", "3R4", "8", "5PP1", "6K1", "3r4"],
    arrow: { fr: 3, fc: 3, tr: 1, tc: 3, label: "DTZ 18" },
    coachEn: "7-piece Syzygy Tablebase confirms forced win (WDL +2, DTZ 18) via Rd7!, cutting off the black king on the 7th rank.",
    coachBn: "৭-পিস Syzygy টেবিলবেস নিশ্চিত জয় (WDL +2, DTZ 18) লক করেছে—Rd7! চালের মাধ্যমে প্রতিপক্ষের কিংকে ৭ম র‍্যাঙ্কে আটকে দেওয়া হয়েছে।",
    telemetry: [
      ["TABLEBASE PROBE", "WDL +2 · DTZ 18"],
      ["RL Q-VALUE UPDATE", "TD(λ) +0.732"],
      ["PASSPORT UNLOCK", "GOLD TIER +60 XP"]
    ]
  }
];

export default function DeskStory() {
  const wrapRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [lang, setLang] = useState<"en" | "bn">("en");

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = wrapRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || window.innerWidth < 960) return;

    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top+=60",
      end: "+=2400",
      pin: true,
      scrub: 0.35,
      onUpdate: (self) => {
        const idx = Math.min(CHAPTERS.length - 1, Math.floor(self.progress * CHAPTERS.length));
        setActiveIdx(idx);
      }
    });

    return () => st.kill();
  }, []);

  const ch = CHAPTERS[activeIdx];
  const grid = parseRowsToGrid(ch.rows);

  return (
    <section id="story" ref={wrapRef} className={`section ${styles.storySection}`}>
      <div className="container">
        <div className={styles.topRow}>
          <div>
            <span className="eyebrow">001 // PINNED SCROLL CHOREOGRAPHY</span>
            <h2 className="display h2" style={{ marginTop: 10 }}>
              FOUR STAGES OF ON-DEVICE INTELLIGENCE.
            </h2>
          </div>
          <div className={`${styles.stepTabs} mono`} role="tablist" aria-label="Intelligence chapters">
            {CHAPTERS.map((c, idx) => (
              <button
                key={c.step}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                className={`${styles.stepBtn} ${idx === activeIdx ? styles.stepBtnActive : ""}`}
                onClick={() => setActiveIdx(idx)}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.stageGrid}>
          {/* Left Narrative + Telemetry */}
          <div className={styles.narrativeCol}>
            <div className={`${styles.chapterMeta} mono`}>
              <span className={styles.limeText}>{ch.step}</span>
              <span>·</span>
              <span>{ch.badge}</span>
            </div>
            <h3 className={styles.chapterTitle}>{ch.title}</h3>
            <p className={styles.chapterSummary}>{ch.summary}</p>

            <div className={`${styles.telemetryBox} mono tnum`}>
              {ch.telemetry.map(([k, v]) => (
                <div key={k} className={styles.telemetryRow}>
                  <span className={styles.muted}>{k}</span>
                  <span className="dotted-leader" />
                  <strong className={styles.limeText}>{v}</strong>
                </div>
              ))}
            </div>

            <div className={styles.progressRail} aria-hidden="true">
              {CHAPTERS.map((c, idx) => (
                <span
                  key={c.step}
                  className={`${styles.progressSeg} ${idx <= activeIdx ? styles.progressSegOn : ""}`}
                />
              ))}
            </div>
          </div>

          {/* Right Live HTML Replica of Board + ROOKAXIS v4.3 Native HUD */}
          <div className={styles.replicaCol}>
            <div className={styles.miniBoardWrap}>
              <div className="board" aria-label={`Stage ${activeIdx + 1} chessboard demonstration`}>
                {grid.map((row, r) =>
                  row.map((p, c) => {
                    const isEndpoints =
                      (ch.arrow.fr === r && ch.arrow.fc === c) || (ch.arrow.tr === r && ch.arrow.tc === c);
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={`sq ${(r + c) % 2 === 0 ? "l" : "d"} ${isEndpoints ? "hl" : ""}`}
                        style={{ display: "grid", placeItems: "center", fontSize: "clamp(20px, 2.5vw, 32px)" }}
                      >
                        {c === 0 ? <span className="coord r">{8 - r}</span> : null}
                        {r === 7 ? <span className="coord f">{FILES[c]}</span> : null}
                        {p ? (
                          <span
                            style={{
                              color: isWhitePiece(p) ? "#F4F6F3" : "#0A0E14",
                              textShadow: isWhitePiece(p)
                                ? "0 1px 2px rgba(0,0,0,0.85)"
                                : "0 0 1px rgba(244,246,243,0.55)"
                            }}
                          >
                            {GLYPHS[p]}
                          </span>
                        ) : null}
                      </div>
                    );
                  })
                )}

                <svg className="board-arrows" viewBox="0 0 800 800" aria-hidden="true">
                  <defs>
                    <marker id="stLime" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                      <polygon points="0 0, 6 3, 0 6" fill="#B7E36A" />
                    </marker>
                    <marker id="stSteel" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                      <polygon points="0 0, 6 3, 0 6" fill="#87949B" />
                    </marker>
                  </defs>
                  {ch.altArrow ? (
                    <line
                      x1={ch.altArrow.fc * 100 + 50}
                      y1={ch.altArrow.fr * 100 + 50}
                      x2={ch.altArrow.tc * 100 + 50}
                      y2={ch.altArrow.tr * 100 + 50}
                      stroke="#87949B"
                      strokeWidth="9"
                      strokeOpacity="0.45"
                      strokeLinecap="round"
                      markerEnd="url(#stSteel)"
                    />
                  ) : null}
                  <line
                    x1={ch.arrow.fc * 100 + 50}
                    y1={ch.arrow.fr * 100 + 50}
                    x2={ch.arrow.tc * 100 + 50}
                    y2={ch.arrow.tr * 100 + 50}
                    stroke="#B7E36A"
                    strokeWidth="13"
                    strokeOpacity="0.88"
                    strokeLinecap="round"
                    markerEnd="url(#stLime)"
                  />
                </svg>
              </div>
            </div>

            {/* Live ROOKAXIS v4.3 HUD Card Replica */}
            <div className={styles.hudReplica}>
              <div className={styles.hudHead}>
                <div className={styles.hudBrand}>
                  <span className={styles.hudDot} />
                  <span className="mono" style={{ fontWeight: 800, letterSpacing: "0.1em", fontSize: 12 }}>
                    ROOKAXIS
                  </span>
                  <span className={`${styles.hwPill} mono`}>{ch.hwBadge}</span>
                </div>
                <button
                  type="button"
                  className={`${styles.langToggle} mono`}
                  onClick={() => setLang((l) => (l === "en" ? "bn" : "en"))}
                  aria-label="Toggle AI Coach language between English and Bengali"
                >
                  {lang === "en" ? "EN → বাংলা" : "বাংলা → EN"}
                </button>
              </div>

              <div className={`${styles.hudHero} tnum`}>
                <div>
                  <span className={styles.hudMove}>{ch.heroMove}</span>
                  <span className={`${styles.wavePill} mono`}>{ch.waveTag}</span>
                </div>
                <span className={`${styles.hudScore} mono`}>{ch.score}</span>
              </div>

              <div className={styles.wdlTrack} aria-label="Win Draw Loss probability bar">
                <span style={{ width: `${ch.wdl[0]}%`, background: "var(--color-accent)" }} />
                <span style={{ width: `${ch.wdl[1]}%`, background: "var(--color-text-muted)" }} />
                <span style={{ width: `${ch.wdl[2]}%`, background: "#2a3846" }} />
              </div>
              <div className={`${styles.wdlLabels} mono tnum`}>
                <span>
                  W {ch.wdl[0]}% · D {ch.wdl[1]}% · L {ch.wdl[2]}%
                </span>
                <span>0-CPL GUARD ACTIVE</span>
              </div>

              <p className={`${styles.hudCoach} ${lang === "bn" ? "bn" : ""}`}>
                {lang === "bn" ? ch.coachBn : ch.coachEn}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
