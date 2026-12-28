"use client";

import { useState } from "react";
import { FILES, parseRowsToGrid } from "@/lib/chess";
import { GITHUB_RELEASES_URL, withBasePath } from "@/lib/motion";
import ChessPieceSvg from "./ChessPieceSvg";
import { DownloadButton, GitHubLinkButton, useLiveReleaseMeta } from "./Controls";
import styles from "./Hero.module.css";

interface HeroStudy {
  id: string;
  tag: string;
  title: string;
  score: string;
  depthTag: string;
  wdl: [number, number, number];
  steps: { label: string; rows: string[]; arrow: [number, number, number, number]; coach: string }[];
}

const HERO_STUDIES: HeroStudy[] = [
  {
    id: "smothered",
    tag: "PUZZLE GAUNTLET · MATE IN 2",
    title: "Philidor's Smothered Queen Sacrifice",
    score: "+M2",
    depthTag: "SF19 D18 · 11ms",
    wdl: [100, 0, 0],
    steps: [
      {
        label: "#1 Qg8+!!",
        rows: ["r4r1k", "6pp", "7N", "8", "8", "1Q6", "6PP", "6K1"],
        arrow: [5, 1, 0, 6],
        coach: "1. Qg8+!! forces 1...Rxg8 (Nh6 covers g8 so Kxg8 is illegal), sealing the h8 corner."
      },
      {
        label: "1... Rxg8",
        rows: ["r4rQk", "6pp", "7N", "8", "8", "8", "6PP", "6K1"],
        arrow: [0, 5, 0, 6],
        coach: "Black's rook is forced onto g8, self-blocking the king's only escape square."
      },
      {
        label: "#2 Nf7#",
        rows: ["r5rk", "5Npp", "8", "8", "8", "8", "6PP", "6K1"],
        arrow: [2, 7, 1, 5],
        coach: "2. Nf7# — Pure smothered checkmate verified in 11ms with 0 centipawn loss."
      }
    ]
  },
  {
    id: "underpromo",
    tag: "UNDERPROMOTION · =N! FORK",
    title: "Grandmaster Knight-Promotion Royal Fork",
    score: "+5.60",
    depthTag: "PUZZLE D19 · =N!",
    wdl: [97, 3, 0],
    steps: [
      {
        label: "#1 f8=N+!! (=N!)",
        rows: ["8", "3q1P2", "6k1", "8", "8", "8", "6PP", "7K"],
        arrow: [1, 5, 0, 5],
        coach: "1. f8=Q?? loses immediately to 1...Qd1#! Only 1. f8=N+!! checks Kg6 while forking Qd7."
      },
      {
        label: "1... Kh6",
        rows: ["5N2", "3q4", "7k", "8", "8", "8", "6PP", "7K"],
        arrow: [0, 5, 1, 3],
        coach: "After 1...Kh6, White captures 2. Nxd7 cleanly (+5.60 winning knight endgame)."
      }
    ]
  }
];

export default function Hero() {
  const rel = useLiveReleaseMeta();
  const [studyIdx, setStudyIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  const study = HERO_STUDIES[studyIdx];
  const activeStep = study.steps[Math.min(stepIdx, study.steps.length - 1)];
  const grid = parseRowsToGrid(activeStep.rows);
  const [fr, fc, tr, tc] = activeStep.arrow;
  const x1 = fc * 100 + 50;
  const y1 = fr * 100 + 50;
  const x2 = tc * 100 + 50;
  const y2 = tr * 100 + 50;

  function nextStep() {
    if (stepIdx + 1 < study.steps.length) {
      setStepIdx(stepIdx + 1);
    } else {
      setStepIdx(0);
    }
  }

  function switchStudy(idx: number) {
    setStudyIdx(idx);
    setStepIdx(0);
  }

  return (
    <section id="hero" className={styles.hero}>
      {/* Subtle Architectural Radial Grid Backdrop (overflow-clipped, pointer-events-none) */}
      <div className={styles.backdrop} aria-hidden="true" />

      <div className={`container ${styles.stage}`}>
        <div className={styles.heroGrid}>
          {/* LEFT: Editorial Typography & Verified Actions */}
          <div className={styles.leftCol}>
            <div className={styles.badgeRow}>
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${styles.releasePill} mono tnum`}
              >
                <span className={styles.pulseDot} aria-hidden="true" />
                <span>RELEASE v{rel.version}</span>
                <span className={styles.sep}>·</span>
                <span>24/24 CI SUITES VERIFIED</span>
              </a>
            </div>

            <div className={styles.brandHeader}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={withBasePath("/brand/knight-emblem-transparent.png")}
                alt=""
                width={44}
                height={44}
                className={styles.heroEmblem}
              />
              <span className="mono" style={{ fontSize: 12, letterSpacing: "0.2em", color: "var(--color-text-muted)" }}>
                ROOKAXIS® CHESS ENGINE LAB · CHROME / BRAVE / EDGE MV3
              </span>
            </div>

            <h1 className={styles.headline}>
              Grandmaster chess intelligence,{" "}
              <span className={styles.accentSpan}>engineered to run locally</span> on your silicon.
            </h1>

            <p className={styles.leadCopy}>
              Unites a <strong>64 MB Stockfish 19 NNUE 0-CPL Strict Arbiter (~3400+ Elo)</strong>,{" "}
              <strong>Leela Chess Zero v0.34</strong>, <strong>Maia Human Policy</strong>, a{" "}
              <span className="mono">4.6 KB</span> C/WASM tactical kernel, Multi-Move Puzzle Solver with{" "}
              <span className="mono">=N!</span> underpromotion detection, 7-piece Syzygy Tablebases, and a 26-volume
              Opening Book Passport inside one featherweight Chrome extension.
            </p>

            <div className={styles.ctaGroup}>
              <DownloadButton size="lg" />
              <a href="#sandbox" className="btn btn-lg">
                <span>Interactive Board Lab</span>
                <span aria-hidden="true">&darr;</span>
              </a>
              <GitHubLinkButton href={GITHUB_RELEASES_URL} label="GitHub Releases" size="lg" />
            </div>

            {/* 4 Crisp Measured Engineering Metrics */}
            <div className={`${styles.metricsStrip} tnum`}>
              <div className={styles.metricItem}>
                <strong className="mono">~3400+</strong>
                <span>SF19 0-CPL GM Lock</span>
              </div>
              <div className={styles.metricItem}>
                <strong className="mono">11.8 µs</strong>
                <span>C/WASM SEE Kernel</span>
              </div>
              <div className={styles.metricItem}>
                <strong className="mono">8.5 ms</strong>
                <span>Wave-1 PUCT MCTS</span>
              </div>
              <div className={styles.metricItem}>
                <strong className="mono">26 / 16</strong>
                <span>ECO Books &amp; Awards</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Interactive Tactical Instrument & Real v4.3.1 HUD Preview */}
          <div className={styles.rightCol}>
            <div className={styles.instrumentCard}>
              <div className={`${styles.instHeader} mono`}>
                <div className={styles.instTabs} role="tablist" aria-label="Hero tactical demonstrations">
                  {HERO_STUDIES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={studyIdx === idx}
                      className={`${styles.instTab} ${studyIdx === idx ? styles.instTabOn : ""}`}
                      onClick={() => switchStudy(idx)}
                    >
                      {idx === 0 ? "Qg8+!! Mate #2" : "f8=N+!! Underpromo"}
                    </button>
                  ))}
                </div>
                <span className={styles.instTag}>{study.depthTag}</span>
              </div>

              {/* Crisp Vector Staunton 8x8 Board */}
              <div className={styles.boardFrame}>
                <div className="board" aria-label={study.title}>
                  {grid.map((row, r) =>
                    row.map((p, c) => {
                      const hl = (r === fr && c === fc) || (r === tr && c === tc);
                      return (
                        <div key={`${r}-${c}`} className={`sq ${(r + c) % 2 === 0 ? "l" : "d"} ${hl ? "hl" : ""}`} style={{ display: "grid", placeItems: "center" }}>
                          {c === 0 ? <span className="coord r">{8 - r}</span> : null}
                          {r === 7 ? <span className="coord f">{FILES[c]}</span> : null}
                          {p ? <ChessPieceSvg piece={p} /> : null}
                        </div>
                      );
                    })
                  )}
                  <svg className="board-arrows" viewBox="0 0 800 800" aria-hidden="true">
                    <defs>
                      <marker id="heroArr" markerWidth="6" markerHeight="6" refX="4.2" refY="3" orient="auto">
                        <polygon points="0 0, 6 3, 0 6" fill="#B7E36A" />
                      </marker>
                    </defs>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#B7E36A"
                      strokeWidth="14"
                      strokeLinecap="round"
                      markerEnd="url(#heroArr)"
                      opacity="0.92"
                    />
                  </svg>
                </div>
              </div>

              {/* Authentic Replica of ROOKAXIS v4.3.1 Simple Mode HUD */}
              <div className={styles.hudReplica}>
                <div className={styles.hudRowTop}>
                  <div className={styles.hudMoveCluster}>
                    <span className={styles.hudMove}>{activeStep.label}</span>
                    <span className={`${styles.hudPill} mono`}>0-CPL GM LOCK</span>
                  </div>
                  <span className={`${styles.hudEval} mono tnum`}>{study.score}</span>
                </div>

                {/* Multi-Move Solution Stepper Strip */}
                <div className={`${styles.solutionBar} mono`}>
                  <span className={styles.solLabel}>SOLUTION</span>
                  <div className={styles.solSteps}>
                    {study.steps.map((st, i) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() => setStepIdx(i)}
                        className={`${styles.solChip} ${i === stepIdx ? styles.solChipActive : ""}`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <button type="button" className={styles.stepActionBtn} onClick={nextStep}>
                    {stepIdx + 1 < study.steps.length ? "Step →" : "Replay"}
                  </button>
                </div>

                <p className={styles.coachLine}>{activeStep.coach}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
