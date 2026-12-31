import { Chess, parseMove, replay, type Color } from "./chess";
import { endVariation, type Variation } from "./engine";
import type { RecordGame } from "./match";
import type { Recall } from "./recall";
import { gradeDecision, materialOffered, type ReviewUpdate } from "./review";

// Retain the evidence needed to recreate a grade, not a second player profile.
// Five plies cover both the retry exercise and the report's suggested move.
type Line = [depth: number, cp: number, mate: number | null, moves: string[]];
type Turn = {
  san: string;
  top: Line;
  played: Line;
  second: Line | null;
  forced: boolean;
  offered: number;
};
export type SavedReview = { version: 1; saved: number; start: string; turns: Turn[]; last: Line };
export type LibraryGame = RecordGame & { report?: SavedReview; finishRecall?: Recall };

const pack = (line: Variation, count = 5): Line => [line.depth, line.cp, line.mate ?? null, line.moves.slice(0, count)];
const line = ([depth, cp, mate, moves]: Line): Variation => ({ depth, cp, moves, ...(mate === null ? {} : { mate }) });
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function validLine(v: Line, last = false) {
  if (!Array.isArray(v) || v.length !== 4) return false;
  const [depth, cp, mate, moves] = v;
  if (!Number.isInteger(depth) || depth < 0 || depth > 255 ||
      !Number.isInteger(cp) || Math.abs(cp) > 100000 ||
      !Array.isArray(moves) || moves.length > 5 || !moves.every(m => typeof m === "string" && uci.test(m))) return false;
  if (!moves.length) return last && depth === 0 && mate === null && (cp === 0 || Math.abs(cp) === 100000);
  return depth > 0 && (mate === null || (Number.isInteger(mate) && Math.abs(mate) <= 1000 &&
    (mate === 0 ? Math.abs(cp) === 100000 : cp === Math.sign(mate) * (100000 - Math.abs(mate)))));
}

// Cheap structural and identity checks for the index. Full replay is deferred
// until an individual report is opened, never once per library row.
export function validReview(record: RecordGame, value: unknown): value is SavedReview {
  if (!value || typeof value !== "object") return false;
  const v = value as SavedReview;
  return v.version === 1 && Number.isSafeInteger(v.saved) && v.saved >= 0 && v.start === record.start &&
    record.moves.length > 0 && Array.isArray(v.turns) && v.turns.length === record.moves.length &&
    validLine(v.last, true) && v.turns.every((turn, i) =>
      !!turn && typeof turn.san === "string" && /^[KQRBNOa-h1-8x=+#-]{2,12}$/.test(turn.san) &&
      typeof turn.forced === "boolean" && Number.isInteger(turn.offered) && turn.offered >= 0 && turn.offered <= 9 &&
      validLine(turn.top) && validLine(turn.played) && turn.played[3][0] === record.moves[i] &&
      (turn.second === null || (validLine(turn.second) && turn.second[3][0] !== turn.top[3][0])));
}

export function captureReview(record: RecordGame, result: ReviewUpdate): SavedReview | undefined {
  const { grades, rows } = result;
  if (!grades.length || grades.length !== record.moves.length || rows.length !== grades.length + 1 ||
      grades.some((g, i) => g.ply !== i + 1 || g.uci !== record.moves[i] || g.best !== g.before.moves[0] ||
        g.before.cp !== rows[i].cp || g.best !== rows[i].moves[0])) return;
  const report: SavedReview = {
    version: 1, saved: Date.now(), start: record.start, last: pack(rows[grades.length]),
    turns: grades.map(g => ({
      san: g.san, top: pack(g.before), played: pack(g.played, 1),
      second: g.runnerUp ? pack(g.runnerUp, 1) : null,
      forced: g.quality === "forced", offered: g.offered
    }))
  };
  return validReview(record, report) ? report : undefined;
}

export function reportGrades(report: SavedReview) {
  const blackFirst = report.start.split(" ")[1] === "b";
  return report.turns.map((turn, i) => {
    const color: Color = (i % 2 === 0) === blackFirst ? "b" : "w";
    const played = line(turn.played);
    const candidates = [line(turn.top)];
    if (turn.second) candidates.push(line(turn.second));
    return gradeDecision({ color, san: turn.san, lan: played.moves[0] },
      candidates, played, i + 1, turn.forced, turn.offered);
  });
}

export function restoreReview(record: RecordGame, value: unknown): ReviewUpdate | undefined {
  if (!validReview(record, value)) return;
  try {
    const game = new Chess(record.start);
    const grades = reportGrades(value);
    for (const grade of grades) {
      const start = game.fen();
      replay(start, grade.before.moves);
      if (grade.runnerUp) replay(start, grade.runnerUp.moves);
      if ((game.moves().length === 1) !== (grade.quality === "forced")) return;
      const move = game.move(parseMove(grade.uci));
      if (move.san !== grade.san || move.color !== grade.color || materialOffered(move) !== grade.offered) return;
    }
    const last = line(value.last);
    const end = endVariation(game);
    if (end ? last.moves.length || end.cp !== last.cp : !last.moves.length) return;
    if (!end) replay(game.fen(), last.moves);
    return { grades, rows: [...grades.map(g => g.before), last] };
  } catch { return; }
}
