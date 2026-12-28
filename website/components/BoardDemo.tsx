"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BoardArrow,
  FILES,
  getPseudoLegalMoves,
  isWhitePiece,
  parseRowsToGrid,
  SANDBOX_POSITIONS,
  STRATEGY_PRESETS_DEMO,
  StrategyPresetInfo
} from "@/lib/chess";
import ChessPieceSvg from "./ChessPieceSvg";
import styles from "./BoardDemo.module.css";

export default function BoardDemo() {
  const [posKey, setPosKey] = useState<string>("tal");
  const [grid, setGrid] = useState<(string | null)[][]>(() => parseRowsToGrid(SANDBOX_POSITIONS.tal.rows));
  const [arrows, setArrows] = useState<BoardArrow[]>(SANDBOX_POSITIONS.tal.arrows);
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [legal, setLegal] = useState<{ tr: number; tc: number }[]>([]);
  const [lastMove, setLastMove] = useState<{ fr: number; fc: number; tr: number; tc: number } | null>(null);
  const [moveLog, setMoveLog] = useState<string>("READY · CLICK PIECE OR PRESS ALT+M");
  const [preset, setPreset] = useState<StrategyPresetInfo>(STRATEGY_PRESETS_DEMO[0]);
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [stealth, setStealth] = useState(false);
  const [reflex, setReflex] = useState(true);

  const loadPos = useCallback((key: string) => {
    const p = SANDBOX_POSITIONS[key] || SANDBOX_POSITIONS.tal;
    setPosKey(p.id);
    setGrid(parseRowsToGrid(p.rows));
    setArrows(p.arrows);
    setSelected(null);
    setLegal([]);
    setLastMove(null);
    setMoveLog(p.notice);
  }, []);

  const executeBestMove = useCallback(() => {
    setArrows((currArrows) => {
      const primary = currArrows.find((a) => a.primary) || currArrows[0];
      if (!primary) return currArrows;
      setGrid((prev) => {
        const next = prev.map((row) => [...row]);
        const piece = next[primary.fr]?.[primary.fc];
        if (!piece) return prev;
        const promoted =
          piece === "P" && primary.tr === 0 ? (primary.badge === "=N!" ? "N" : "Q") : piece;
        next[primary.tr][primary.tc] = promoted;
        next[primary.fr][primary.fc] = null;
        setLastMove({ fr: primary.fr, fc: primary.fc, tr: primary.tr, tc: primary.tc });
        setMoveLog(
          `AUTO-DISPATCHED: ${FILES[primary.fc]}${8 - primary.fr} → ${FILES[primary.tc]}${8 - primary.tr}${
            promoted !== piece ? `=${promoted}!` : ""
          } (${preset.latency})`
        );
        return next;
      });
      setSelected(null);
      setLegal([]);
      return [];
    });
  }, [preset.latency]);

  // Real extension keyboard shortcuts right on the live website!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "c") {
        e.preventDefault();
        setStealth((v) => !v);
      } else if (k === "r") {
        e.preventDefault();
        setReflex((v) => !v);
      } else if (k === "l") {
        e.preventDefault();
        setLang((v) => (v === "en" ? "bn" : "en"));
      } else if (k === "b") {
        e.preventDefault();
        setPreset(STRATEGY_PRESETS_DEMO[1]);
        loadPos("tal");
      } else if (k === "u") {
        e.preventDefault();
        setPreset(STRATEGY_PRESETS_DEMO[0]);
      } else if (k === "m") {
        e.preventDefault();
        executeBestMove();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [executeBestMove, loadPos]);

  const currentPos = SANDBOX_POSITIONS[posKey] || SANDBOX_POSITIONS.tal;

  function onSquareClick(ar: number, ac: number) {
    const hit = legal.find((m) => m.tr === ar && m.tc === ac);
    if (hit && selected) {
      const next = grid.map((row) => [...row]);
      const moving = next[selected.r][selected.c];
      const promoted = moving === "P" && ar === 0 ? (posKey === "underpromo" ? "N" : "Q") : moving;
      next[ar][ac] = promoted;
      next[selected.r][selected.c] = null;
      setGrid(next);
      setLastMove({ fr: selected.r, fc: selected.c, tr: ar, tc: ac });
      setMoveLog(
        `PLAYED: ${FILES[selected.c]}${8 - selected.r} → ${FILES[ac]}${8 - ar}${
          promoted !== moving ? `=${promoted}` : ""
        }`
      );
      setSelected(null);
      setLegal([]);
      setArrows([]);
      return;
    }

    const p = grid[ar]?.[ac];
    if (p && isWhitePiece(p)) {
      setSelected({ r: ar, c: ac });
      setLegal(getPseudoLegalMoves(grid, ar, ac));
    } else {
      setSelected(null);
      setLegal([]);
    }
  }

  return (
    <section id="sandbox" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              Interactive Board &amp; Hotkey Lab · <span className="bn">লাইভ এক্সটেনশন ডেমো</span>
            </span>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "clamp(2rem, 4.4vw, 3.6rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.04
              }}
            >
              Move pieces, switch tactical scenarios, and test hotkeys live.
            </h2>
          </div>
          <p className="lede">
            Click any White piece to move, explore forced mates, <span className="mono">=N!</span> underpromotions, and
            7-piece Syzygy positions, toggle <span className="bn">বাংলা</span>/EN AI coaching, or press real extension
            hotkeys (<span className="mono">Alt+M</span>, <span className="mono">Alt+B</span>,{" "}
            <span className="mono">Alt+U</span>, <span className="mono">Alt+L</span>, <span className="mono">Alt+C</span>
            ).
          </p>
        </div>

        {/* Scenario Switcher Strip */}
        <div className={`${styles.posBar} mono`} role="group" aria-label="Tactical test scenarios">
          {Object.values(SANDBOX_POSITIONS).map((p) => {
            const on = p.id === posKey;
            return (
              <button
                key={p.id}
                type="button"
                className={`${styles.posBtn} ${on ? styles.posBtnActive : ""}`}
                onClick={() => loadPos(p.id)}
              >
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Split Board + ROOKAXIS v4.3 Control Center HUD */}
        <div className={styles.sandboxShell}>
          {/* LEFT: Playable 8x8 Chessboard + Vertical Eval Bar + SVG Tactical Arrows */}
          <div className={styles.boardPane}>
            <div className={`${styles.boardMeta} mono`}>
              <div className={styles.turnTag}>
                <span className={styles.dotLime} />
                <span>{currentPos.eco}</span>
              </div>
              <div className={styles.boardControls}>
                <button type="button" className={styles.miniAction} onClick={executeBestMove}>
                  Play Best [Alt+M]
                </button>
                <button type="button" className={styles.miniAction} onClick={() => setFlipped((f) => !f)}>
                  Flip Board
                </button>
              </div>
            </div>

            <div className={styles.boardStage}>
              {/* Docked Vertical Evaluation Bar */}
              <div className={styles.evalBar} aria-label={`Evaluation ${preset.eval}`}>
                <div className={styles.evalBlack} style={{ height: `${currentPos.blackBarPct}%` }} />
                <div className={styles.evalWhite} />
                <div className={styles.evalMidline} />
              </div>

              {/* Playable 8x8 Grid */}
              <div className={styles.boardSquareWrap}>
                <div className="board" role="grid" aria-label="Interactive ROOKAXIS sandbox chessboard">
                  {Array.from({ length: 8 }).map((_, r) =>
                    Array.from({ length: 8 }).map((__, c) => {
                      const ar = flipped ? 7 - r : r;
                      const ac = flipped ? 7 - c : c;
                      const p = grid[ar]?.[ac];
                      const isSel = selected?.r === ar && selected?.c === ac;
                      const isLeg = legal.some((m) => m.tr === ar && m.tc === ac);
                      const isLast =
                        lastMove &&
                        ((lastMove.fr === ar && lastMove.fc === ac) || (lastMove.tr === ar && lastMove.tc === ac));

                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          aria-label={`Square ${FILES[ac]}${8 - ar}${p ? ` ${p}` : ""}`}
                          onClick={() => onSquareClick(ar, ac)}
                          className={`sq ${(ar + ac) % 2 === 0 ? "l" : "d"} ${isLast ? "hl" : ""} ${isSel ? "sel" : ""} ${styles.sqBtn}`}
                        >
                          {c === 0 ? <span className="coord r">{8 - ar}</span> : null}
                          {r === 7 ? <span className="coord f">{FILES[ac]}</span> : null}
                          {p ? <ChessPieceSvg piece={p} size="78%" /> : null}
                          {isLeg ? (
                            <span className={p ? styles.captureRing : styles.moveDot} aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })
                  )}

                  {/* SVG Tactical Arrows & Brilliance Badges */}
                  <svg className="board-arrows" viewBox="0 0 800 800" aria-hidden="true">
                    <defs>
                      <marker id="sbLime" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                        <polygon points="0 0, 6 3, 0 6" fill="#B7E36A" />
                      </marker>
                      <marker id="sbSteel" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                        <polygon points="0 0, 6 3, 0 6" fill="#87949B" />
                      </marker>
                    </defs>
                    {arrows.map((a, idx) => {
                      const fr = flipped ? 7 - a.fr : a.fr;
                      const fc = flipped ? 7 - a.fc : a.fc;
                      const tr = flipped ? 7 - a.tr : a.tr;
                      const tc = flipped ? 7 - a.tc : a.tc;
                      const x1 = fc * 100 + 50;
                      const y1 = fr * 100 + 50;
                      const x2 = tc * 100 + 50;
                      const y2 = tr * 100 + 50;
                      return (
                        <g key={idx}>
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={a.primary ? "#B7E36A" : "#87949B"}
                            strokeWidth={a.primary ? "13" : "8"}
                            strokeOpacity={a.primary ? "0.86" : "0.45"}
                            strokeLinecap="round"
                            markerEnd={a.primary ? "url(#sbLime)" : "url(#sbSteel)"}
                          />
                          {a.badge ? (
                            <g transform={`translate(${x2 + 22}, ${y2 - 24})`}>
                              <rect x="-20" y="-14" width="40" height="26" rx="4" fill="#111820" stroke="#B7E36A" strokeWidth="2" />
                              <text
                                x="0"
                                y="4"
                                textAnchor="middle"
                                fill="#B7E36A"
                                fontSize="15"
                                fontWeight="800"
                                fontFamily="monospace"
                              >
                                {a.badge}
                              </text>
                            </g>
                          ) : null}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            <div className={`${styles.boardFooter} mono tnum`}>
              <div className={styles.legend}>
                <span>
                  <i className={styles.dotLime} /> PRIMARY / BRILLIANT !!
                </span>
                <span>
                  <i className={styles.dotSteel} /> 2-PLY TRAP / SECONDARY
                </span>
              </div>
              <span className={styles.moveLogText}>{moveLog}</span>
            </div>
          </div>

          {/* RIGHT: ROOKAXIS v4.3 Control Center HUD Replica */}
          <div className={`${styles.hudPane} ${stealth ? styles.hudStealth : ""}`}>
            <div className={styles.hudTopBar}>
              <div className={styles.hudTitleGroup}>
                <span className={styles.dotLime} />
                <span className="mono" style={{ fontWeight: 800, letterSpacing: "0.12em", fontSize: 12 }}>
                  ROOKAXIS v4.3 HUD
                </span>
              </div>
              <div className={styles.hudTopBtns}>
                <button
                  type="button"
                  className={`${styles.hudMiniBtn} mono`}
                  onClick={() => setStealth((v) => !v)}
                >
                  {stealth ? "STEALTH: ON" : "STEALTH [Alt+C]"}
                </button>
                <button
                  type="button"
                  className={`${styles.hudMiniBtn} ${reflex ? styles.hudMiniBtnLime : ""} mono`}
                  onClick={() => setReflex((v) => !v)}
                >
                  {reflex ? "1MS REFLEX: ON" : "REFLEX: OFF"}
                </button>
              </div>
            </div>

            {/* 3-Column Live Telemetry Strip */}
            <div className={`${styles.hudMetrics} mono tnum`}>
              <div className={styles.metricCell}>
                <span className={styles.metricLabel}>EVALUATION</span>
                <strong className={styles.metricEval}>
                  {posKey === "puzzle" || posKey === "underpromo" || posKey === "syzygy"
                    ? currentPos.evalScore
                    : preset.eval}
                </strong>
              </div>
              <div className={styles.metricCell}>
                <span className={styles.metricLabel}>DECISION LATENCY</span>
                <strong className={styles.metricVal}>
                  {reflex ? "0.2ms" : preset.latency} <span className={styles.hitTag}>HIT</span>
                </strong>
              </div>
              <div className={styles.metricCell}>
                <span className={styles.metricLabel}>ACTIVE BACKEND</span>
                <strong className={styles.metricVal}>{preset.engine}</strong>
              </div>
            </div>

            {/* Conditional Puzzle Sequencer / Syzygy Banner */}
            {currentPos.puzzleSeq ? (
              <div className={`${styles.specialBanner} mono`}>
                <span>PUZZLE SEQUENCER:</span>
                <strong>{currentPos.puzzleSeq.join(" → ")}</strong>
              </div>
            ) : null}
            {currentPos.syzygyBadge ? (
              <div className={`${styles.specialBanner} mono`}>
                <span>ENDGAME TABLEBASE:</span>
                <strong>{currentPos.syzygyBadge}</strong>
              </div>
            ) : null}

            {/* Strategy Mode Selector */}
            <div className={styles.hudBlock}>
              <div className={`${styles.blockHeader} mono`}>
                <span>STRATEGY PRESET (v4.3 MODES)</span>
                <span style={{ color: "var(--color-accent)" }}>{preset.shortTag}</span>
              </div>
              <div className={`${styles.presetGrid} mono`}>
                {STRATEGY_PRESETS_DEMO.map((p) => {
                  const on = p.id === preset.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`${styles.presetBtn} ${on ? styles.presetBtnActive : ""}`}
                      onClick={() => setPreset(p)}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Softmax Candidate Policy Bars & Motif Bitmask Pills */}
            <div className={styles.hudBlock}>
              <div className={`${styles.blockHeader} mono`}>
                <span>SOFTMAX CANDIDATE POLICY (%)</span>
                <span>CM-CORE.WASM</span>
              </div>
              <div className={`${styles.barsList} mono tnum`}>
                {(currentPos.posCandidates || preset.candidates).map((cand, idx) => (
                  <div key={cand.mv} className={styles.barItem}>
                    <div className={styles.barMeta}>
                      <strong style={{ color: idx === 0 ? "var(--color-accent)" : "var(--color-text)" }}>
                        {cand.mv}
                      </strong>
                      <span>
                        {cand.score} · <strong>{cand.pct}%</strong>
                      </span>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={idx === 0 ? styles.barFillLime : styles.barFillSteel}
                        style={{ width: `${cand.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className={`${styles.motifsRow} mono`}>
                {preset.motifs.map((m, idx) => (
                  <span key={m} className={idx === 0 ? styles.motifLime : styles.motifSteel}>
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Bilingual Explainable AI Coach */}
            <div className={styles.coachBlock}>
              <div className={styles.coachHead}>
                <span className="micro">WHY THIS MOVE? // EXPLAINABLE AI COACH</span>
                <div className={`${styles.langSwitch} mono`}>
                  <button
                    type="button"
                    className={lang === "en" ? styles.langOn : styles.langOff}
                    onClick={() => setLang("en")}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    className={`${lang === "bn" ? styles.langOn : styles.langOff} bn`}
                    onClick={() => setLang("bn")}
                  >
                    বাংলা
                  </button>
                </div>
              </div>
              <p className={`${styles.coachBody} ${lang === "bn" ? "bn" : ""}`}>
                {lang === "bn" ? currentPos.posBn || preset.bn : currentPos.posEn || preset.en}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
