"use client";

import { useState } from "react";
import styles from "./EngineLab.module.css";

type TabId = "tri" | "kernel" | "mv3";

export default function EngineLab() {
  const [tab, setTab] = useState<TabId>("tri");

  return (
    <section id="engines" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              Tri-AI &amp; Zero-GC WebAssembly Architecture · <span className="bn">ইঞ্জিন আর্কিটেকচার</span>
            </span>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "clamp(2rem, 4.3vw, 3.5rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.05
              }}
            >
              Three search paradigms fused under one 0-CPL arbiter.
            </h2>
          </div>
          <div className={styles.tabGroup} role="tablist" aria-label="Engine architecture views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "tri"}
              className={`${styles.tabBtn} ${tab === "tri" ? styles.tabBtnOn : ""}`}
              onClick={() => setTab("tri")}
            >
              01 TRI-AI MATRIX
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "kernel"}
              className={`${styles.tabBtn} ${tab === "kernel" ? styles.tabBtnOn : ""}`}
              onClick={() => setTab("kernel")}
            >
              02 CM-CORE.WASM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mv3"}
              className={`${styles.tabBtn} ${tab === "mv3" ? styles.tabBtnOn : ""}`}
              onClick={() => setTab("mv3")}
            >
              03 MV3 PIPELINE
            </button>
          </div>
        </div>

        {tab === "tri" ? (
          <div className={styles.triGrid}>
            {/* Card 1: Stockfish 19 NNUE */}
            <article className={styles.engineCard}>
              <div className={`${styles.cardTop} mono`}>
                <span className={styles.limeText}>ENGINE 01 // ALPHA-BETA NNUE</span>
                <span>1.84 MB WASM</span>
              </div>
              <h3 className={styles.cardTitle}>Stockfish 19 Lite + Aux Trap Worker</h3>
              <p className={styles.cardBody}>
                Primary tactical alpha-beta search with 64 MB transposition hash for the{" "}
                <strong>Unbeatable 3400+ 0-CPL Arbiter</strong>, paired with an isolated secondary Stockfish worker (
                <span className="mono">sfAuxRunner</span>) dedicated to 2-ply opponent refutation cliff probes and
                speculative pondering.
              </p>
              {/* Animated SVG Alpha-Beta Pruning Tree */}
              <svg className={styles.diagramSvg} viewBox="0 0 320 120" aria-hidden="true">
                <line x1="160" y1="16" x2="70" y2="58" stroke="#B7E36A" strokeWidth="2" />
                <line x1="160" y1="16" x2="160" y2="58" stroke="#87949B" strokeWidth="1.2" strokeDasharray="3 3" />
                <line x1="160" y1="16" x2="250" y2="58" stroke="#87949B" strokeWidth="1.2" strokeDasharray="3 3" />
                <line x1="70" y1="58" x2="36" y2="102" stroke="#B7E36A" strokeWidth="2" />
                <line x1="70" y1="58" x2="104" y2="102" stroke="#87949B" strokeWidth="1.2" />
                <line x1="250" y1="58" x2="230" y2="96" stroke="#ef6b5b" strokeWidth="1.2" strokeDasharray="2 2" />
                <circle cx="160" cy="16" r="6" fill="#B7E36A" />
                <circle cx="70" cy="58" r="5" fill="#B7E36A" />
                <circle cx="160" cy="58" r="4" fill="#87949B" />
                <circle cx="250" cy="58" r="4" fill="#ef6b5b" />
                <circle cx="36" cy="102" r="5" fill="#B7E36A" />
                <circle cx="104" cy="102" r="4" fill="#87949B" />
                <text x="255" y="106" fill="#87949B" fontSize="9" fontFamily="monospace">
                  BETA CUTOFF
                </text>
                <text x="12" y="116" fill="#B7E36A" fontSize="9" fontFamily="monospace">
                  PV1 0-CPL
                </text>
              </svg>
              <div className={`${styles.cardFoot} mono tnum`}>
                <span>GAUNTLET: Qg8+!! #2</span>
                <span className={styles.limeText}>12 MS SOLVE</span>
              </div>
            </article>

            {/* Card 2: Leela Chess Zero v0.34 */}
            <article className={styles.engineCard}>
              <div className={`${styles.cardTop} mono`}>
                <span className={styles.limeText}>ENGINE 02 // NEURAL PUCT MCTS</span>
                <span>38.57 MB WASM</span>
              </div>
              <h3 className={styles.cardTitle}>Leela Chess Zero v0.34 (t1-256x10)</h3>
              <p className={styles.cardBody}>
                Multi-threaded Emscripten pthreads MCTS engine running inside Chrome Offscreen COOP/COEP SharedArrayBuffer
                isolation. Evaluates WDL probabilities, Moves-Left head (<span className="mono">UCI_ShowMovesLeft</span>
                ), dynamic Contempt, and long-horizon positional suffocation.
              </p>
              {/* SVG PUCT Visit Distribution */}
              <svg className={styles.diagramSvg} viewBox="0 0 320 120" aria-hidden="true">
                <rect x="20" y="22" width="196" height="14" fill="rgba(183,227,106,0.2)" stroke="#B7E36A" />
                <rect x="20" y="22" width="152" height="14" fill="#B7E36A" />
                <text x="224" y="33" fill="#F4F6F3" fontSize="10" fontFamily="monospace">
                  N=64% Q=+0.61
                </text>
                <rect x="20" y="52" width="196" height="14" fill="rgba(135,148,155,0.12)" stroke="#293746" />
                <rect x="20" y="52" width="52" height="14" fill="#87949B" />
                <text x="224" y="63" fill="#87949B" fontSize="10" fontFamily="monospace">
                  N=24% Q=+0.44
                </text>
                <rect x="20" y="82" width="196" height="14" fill="rgba(135,148,155,0.12)" stroke="#293746" />
                <rect x="20" y="82" width="24" height="14" fill="#87949B" />
                <text x="224" y="93" fill="#87949B" fontSize="10" fontFamily="monospace">
                  N=12% Q=+0.31
                </text>
              </svg>
              <div className={`${styles.cardFoot} mono tnum`}>
                <span>EMBEDDED NET</span>
                <span className={styles.limeText}>T1-256x10-SWA</span>
              </div>
            </article>

            {/* Card 3: Maia Human Policy + Custom .pb.gz */}
            <article className={styles.engineCard}>
              <div className={`${styles.cardTop} mono`}>
                <span className={styles.limeText}>ENGINE 03 // HUMAN POLICY NETS</span>
                <span>3.83 MB BUNDLED</span>
              </div>
              <h3 className={styles.cardTitle}>Maia 1100 / 1500 / 1900 + Custom Nets</h3>
              <p className={styles.cardBody}>
                Ships with bundled <span className="mono">maia-1100</span>, <span className="mono">maia-1500</span>, and{" "}
                <span className="mono">maia-1900.pb.gz</span> weights plus 1-click hot-swapping for Maia 1200–2200 or
                user-uploaded <span className="mono">.pb.gz</span> networks stored in IndexedDB—powering human-like move
                selection and Dynamic Elo matching.
              </p>
              {/* SVG Human Elo Policy Curves */}
              <svg className={styles.diagramSvg} viewBox="0 0 320 120" aria-hidden="true">
                <path
                  d="M 16 102 Q 90 95, 145 40 T 304 24"
                  fill="none"
                  stroke="#B7E36A"
                  strokeWidth="2.2"
                />
                <path
                  d="M 16 102 Q 110 70, 180 58 T 304 52"
                  fill="none"
                  stroke="#87949B"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <circle cx="145" cy="40" r="4.5" fill="#B7E36A" />
                <text x="154" y="36" fill="#B7E36A" fontSize="9.5" fontFamily="monospace">
                  MAIA-1900 PRIOR
                </text>
                <text x="184" y="74" fill="#87949B" fontSize="9.5" fontFamily="monospace">
                  MAIA-1500 CLUB
                </text>
              </svg>
              <div className={`${styles.cardFoot} mono tnum`}>
                <span>HOT-SWAP STORE</span>
                <span className={styles.limeText}>INDEXEDDB .PB.GZ</span>
              </div>
            </article>
          </div>
        ) : null}

        {tab === "kernel" ? (
          <div className={styles.panelBox}>
            <div className={styles.kernelGrid}>
              <div>
                <div className="micro" style={{ color: "var(--color-accent)" }}>
                  ENGINE/SRC/CM_CORE.C → ENGINE/CM-CORE.WASM (4,621 BYTES)
                </div>
                <h3 className={styles.cardTitle} style={{ marginTop: 10 }}>
                  Zero-GC C/WebAssembly Tactical Co-Processor &amp; Cortex-MLP
                </h3>
                <div className={`${styles.layerBoxes} mono tnum`}>
                  <div className={styles.layerCell}>
                    <strong>32</strong>
                    <span>BITBOARD INPUTS</span>
                  </div>
                  <div className={styles.layerCell}>
                    <strong>32</strong>
                    <span>HIDDEN ReLU</span>
                  </div>
                  <div className={styles.layerCell}>
                    <strong>16</strong>
                    <span>TACTICAL DENSE</span>
                  </div>
                  <div className={`${styles.layerCell} ${styles.layerCellLime}`}>
                    <strong>06</strong>
                    <span>SOFTMAX HEADS</span>
                  </div>
                </div>
                <p className={styles.cardBody} style={{ marginTop: 16 }}>
                  Executes Static Exchange Evaluation (<span className="mono">cm_see</span>), 64-square attack bitboards,
                  pin/skewer/fork/king-ring motif bitmasks, and a 4-layer neural forward pass inside a single 64 KB
                  WebAssembly linear memory page in under <strong style={{ color: "var(--color-accent)" }}>0.15ms</strong>.
                </p>
              </div>
              <div className={`${styles.benchBox} mono tnum`}>
                <div className={styles.benchHead}>C-PARITY BENCHMARKS (8/8 VERIFIED)</div>
                <div className={styles.benchRow}>
                  <span>WASM BINARY FOOTPRINT</span>
                  <span className="dotted-leader" />
                  <strong>4,621 BYTES</strong>
                </div>
                <div className={styles.benchRow}>
                  <span>STATIC EXCHANGE (CM_SEE)</span>
                  <span className="dotted-leader" />
                  <strong className={styles.limeText}>0.08 MS</strong>
                </div>
                <div className={styles.benchRow}>
                  <span>MLP 32→32→16→6 PASS</span>
                  <span className="dotted-leader" />
                  <strong className={styles.limeText}>0.06 MS</strong>
                </div>
                <div className={styles.benchRow}>
                  <span>LINEAR MEMORY</span>
                  <span className="dotted-leader" />
                  <strong>64 KB (1 PAGE)</strong>
                </div>
                <div className={styles.benchRow}>
                  <span>COMPILER SUITE</span>
                  <span className="dotted-leader" />
                  <strong>build-wasm-kernel.js</strong>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "mv3" ? (
          <div className={styles.panelBox}>
            <div className={`${styles.pipelineGrid} mono`}>
              <div className={styles.pipeNode}>
                <span className={styles.limeText}>01 // PAGE HOOK</span>
                <strong>content/page-hook.js</strong>
                <p>Featherweight cached board &amp; clock state reader on Chess.com &amp; Lichess.</p>
              </div>
              <div className={styles.pipeNode}>
                <span className={styles.limeText}>02 // WAVE-1 &lt;15MS</span>
                <strong>content/webgpu-mcts.js</strong>
                <p>WGSL discrete GPU compute shader + fast PUCT MCTS instant first-think.</p>
              </div>
              <div className={`${styles.pipeNode} ${styles.pipeNodeAccent}`}>
                <span className={styles.limeText}>03 // OFFSCREEN HOST</span>
                <strong>offscreen.js (COOP/COEP)</strong>
                <p>SF19 + Aux SF19 + Lc0 pthreads + Maia + Ponder-Tree Cache (&lt;1ms hits).</p>
              </div>
              <div className={styles.pipeNode}>
                <span className={styles.limeText}>04 // HUD &amp; RL</span>
                <strong>ui.js · rl-elo.js · arrows.js</strong>
                <p>Native Simple/Studio HUD, curved SVG arrows, TD(λ) RL &amp; Opening Passport.</p>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
