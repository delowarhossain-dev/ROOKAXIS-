import { Chess, parseMove, type Color, type Move, type PieceSymbol } from "./chess";
import { endVariation, type Engine, type Variation } from "./engine";

export const qualities = ["brilliant", "best", "excellent", "good", "inaccuracy", "mistake", "blunder", "forced"] as const;
export type Quality = typeof qualities[number];
export const qualityNames: Record<Quality, [string, string]> = {
  brilliant: ["Brilliant", "অসাধারণ"], best: ["Best", "সেরা"], excellent: ["Excellent", "চমৎকার"],
  good: ["Good", "ভালো"], inaccuracy: ["Inaccuracy", "অসতর্কতা"], mistake: ["Mistake", "ভুল"],
  blunder: ["Blunder", "বড় ভুল"], forced: ["Forced", "একমাত্র চাল"]
};
export const qualitySymbols: Record<Quality, string> = {
  brilliant: "!!", best: "★", excellent: "!", good: "✓", inaccuracy: "?!", mistake: "?", blunder: "??", forced: "□"
};
export type MoveGrade = {
  ply: number; color: Color; san: string; uci: string; quality: Quality;
  /** Loss of expected score, in percentage points, from the mover's view. */
  loss: number; accuracy: number; before: Variation; played: Variation;
  best: string; alternative: string; depth: number; offered: number;
  runnerUp?: Variation;
  reason: "forced" | "sacrifice" | "missed-mate" | "allows-mate" | "best" | "loss";
};
export type ReviewUpdate = { rows: Variation[]; grades: MoveGrade[] };

/** A disclosed evaluation mapping, not a calibrated win probability or rating. */
export function expectedScore(cp: number, color: Color): number {
  return (1 + Math.tanh((color === "w" ? cp : -cp) / 500)) / 2;
}
const values: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Material offered on the destination, after credit for this capture and the
 * best immediate recapture. Legal moves exclude pinned/king-illegal captures. */
export function materialOffered(move: Move): number {
  if (move.piece === "p" || move.piece === "k" || move.promotion) return 0;
  const position = new Chess(move.after);
  let offered = 0;
  for (const capture of position.moves({ verbose: true })) {
    if (capture.to !== move.to || !capture.captured) continue;
    const reply = new Chess(move.after);
    reply.move(capture.lan);
    const recapture = Math.max(0, ...reply.moves({ verbose: true })
      .filter(m => m.to === capture.to && m.captured).map(m => values[m.captured!]));
    offered = Math.max(offered, values[move.piece] - values[move.captured || "k"] - recapture);
  }
  return offered;
}

export function gradeMove(move: Move, lines: Variation[], played: Variation, ply: number): MoveGrade {
  return gradeDecision(move, lines, played, ply, new Chess(move.before).moves().length === 1, materialOffered(move));
}

/** Use the same scoring rules for live searches and stored engine evidence. */
export function gradeDecision(move: Pick<Move, "lan" | "san" | "color">, lines: Variation[], played: Variation,
  ply: number, forced: boolean, offered: number): MoveGrade {
  const before = lines[0];
  if (!before || !Number.isFinite(before.cp) || !Number.isFinite(played.cp)) throw Error("Missing evaluation");
  const best = before.moves[0] || move.lan;
  const alternative = lines.find(line => line.moves[0] && line.moves[0] !== move.lan)?.moves[0] || "";
  const isBest = best === move.lan;
  // A restricted search can occasionally exceed the unrestricted search.
  // Clamp search noise instead of awarding negative loss or >100 accuracy.
  const loss = isBest ? 0 : Math.max(0, expectedScore(before.cp, move.color) - expectedScore(played.cp, move.color)) * 100;
  const sign = move.color === "w" ? 1 : -1;
  const winningMate = before.mate !== undefined && before.mate * sign > 0;
  const keepsMate = (played.mate !== undefined && played.mate * sign > 0) || played.cp * sign >= 99900;
  const allowsMate = !isBest && played.mate !== undefined && played.mate * sign < 0 &&
    !(before.mate !== undefined && before.mate * sign < 0) && expectedScore(before.cp, move.color) >= .1;
  let quality: Quality = isBest ? "best" : loss <= 2 ? "excellent" : loss <= 5 ? "good" :
    loss <= 10 ? "inaccuracy" : loss <= 20 ? "mistake" : "blunder";
  let reason: MoveGrade["reason"] = isBest ? "best" : "loss";
  if (winningMate && !keepsMate && !isBest) { quality = loss > 20 ? "blunder" : "mistake"; reason = "missed-mate"; }
  if (allowsMate) { quality = "blunder"; reason = "allows-mate"; }
  const runnerUp = lines.find(line => line.moves[0] !== best);
  const gap = runnerUp ? expectedScore(before.cp, move.color) - expectedScore(runnerUp.cp, move.color) : 0;
  // Conservative, public Rookaxis heuristic. Never infer brilliance merely
  // from a large evaluation gain caused by the opponent's previous move.
  if (isBest && offered >= 2 && Math.min(before.depth, played.depth) >= 12 &&
      expectedScore(played.cp, move.color) >= .45 && gap >= .05 && runnerUp && Math.min(before.depth, runnerUp.depth) >= 12) {
    quality = "brilliant"; reason = "sacrifice";
  }
  if (forced) { quality = "forced"; reason = "forced"; }
  return { ply, color: move.color, san: move.san, uci: move.lan, quality, loss, accuracy: 100 * Math.exp(-loss / 25),
    before, played, best, alternative, runnerUp, depth: Math.min(before.depth, played.depth), offered, reason };
}

export function reviewSummary(grades: MoveGrade[], color: Color) {
  const moves = grades.filter(move => move.color === color);
  const scored = moves.filter(move => move.quality !== "forced");
  const counts = Object.fromEntries(qualities.map(key => [key, moves.filter(move => move.quality === key).length])) as Record<Quality, number>;
  return { counts, total: moves.length, accuracy: scored.length ? scored.reduce((sum, move) => sum + move.accuracy, 0) / scored.length : null };
}

/** One serialized engine; aborting rejects outstanding work. Game history is
 * preserved while advancing so actual repetition draws remain terminal. */
export async function reviewGame(engine: Pick<Engine, "search">, start: string, moves: readonly string[], signal: AbortSignal,
  update: (result: ReviewUpdate) => void, budget = { depth: 15, time: 650 }): Promise<ReviewUpdate> {
  const position = new Chess(start), rows: Variation[] = [], grades: MoveGrade[] = [];
  const check = () => { if (signal.aborted) throw new DOMException("Stopped", "AbortError"); };
  const evaluate = async () => {
    check();
    const terminal = endVariation(position);
    if (terminal) return [terminal];
    const result = await engine.search({ fen: position.fen(), ...budget, lines: 2, signal });
    check();
    if (!result.lines[0]) throw Error("Missing engine score");
    return result.lines;
  };
  let lines = await evaluate();
  rows.push(lines[0]); update({ rows: [...rows], grades: [] });
  for (let i = 0; i < moves.length; i++) {
    check();
    const fen = position.fen(), uci = moves[i];
    let played = lines.find(line => line.moves[0] === uci);
    if (!played) {
      const restricted = await engine.search({ fen, ...budget, lines: 1, searchMoves: [uci], signal });
      check();
      played = restricted.lines[0];
    }
    if (!played) throw Error("Missing played-move score");
    const move = position.move(parseMove(uci));
    const grade = gradeMove(move, lines, played, i + 1);
    const next = await evaluate();
    check();
    grades.push(grade); rows.push(next[0]); lines = next;
    update({ rows: [...rows], grades: [...grades] });
  }
  return { rows, grades };
}
