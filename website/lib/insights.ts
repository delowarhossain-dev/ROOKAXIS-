import { DEFAULT_POSITION, type Color } from "./chess";
import { asGame, type RecordGame } from "./match";
import type { MoveGrade } from "./review";
import { reportGrades, type LibraryGame } from "./saved-review";
import { recognizeOpening } from "./study";

export type Perspective = "mine" | Color;
export type Sample = {
  record: RecordGame;
  color: Color;
  accuracy: number;
  moves: MoveGrade[];
  opening?: ReturnType<typeof recognizeOpening>;
  focus: MoveGrade;
};

export const personalSide = (game: RecordGame) =>
  (game.kind === "bot" || game.kind === "online") && game.ended ? game.side : undefined;

export function defaultPerspective(games: LibraryGame[]): Perspective {
  let white = false, black = false;
  for (const game of games) {
    if (!game.report) continue;
    const mine = personalSide(game);
    const whiteFirst = game.start.split(" ")[1] === "w";
    for (const [i, turn] of game.report.turns.entries()) {
      if (turn.forced) continue;
      const color = (i % 2 === 0) === whiteFirst ? "w" : "b";
      if (mine === color) return "mine";
      if (color === "w") white = true;
      else black = true;
    }
  }
  return white ? "w" : black ? "b" : "mine";
}

export const missed = (m: MoveGrade) => m.quality === "blunder" || m.quality === "mistake" || m.quality === "inaccuracy";
const average = (moves: MoveGrade[]) => moves.reduce((sum, m) => sum + m.accuracy, 0) / moves.length;

export function moveLabel(game: RecordGame, grade: MoveGrade) {
  const fen = game.start.split(" ");
  const n = Number(fen[5]) + Math.floor((grade.ply - 1 + (fen[1] === "b" ? 1 : 0)) / 2);
  return n + (grade.color === "w" ? ". " : "… ") + grade.san;
}

export function insights(games: LibraryGame[], perspective: Perspective) {
  const samples: Sample[] = [];
  for (const game of games) {
    const color = perspective === "mine" ? personalSide(game) : perspective;
    if (!color || !game.report) continue;
    const grades = reportGrades(game.report);
    const moves = grades.filter(m => m.color === color && m.quality !== "forced");
    if (!moves.length) continue;
    const opening = game.start === DEFAULT_POSITION ? recognizeOpening(grades.map(m => m.san)) : undefined;
    const focus = moves.filter(missed).sort((a, b) => b.loss - a.loss)[0] ||
      moves.find(m => m.quality === "brilliant") || moves[moves.length - 1];
    samples.push({ record: asGame(game), color, accuracy: average(moves), moves, opening, focus });
  }
  samples.sort((a, b) => a.record.date - b.record.date);
  const moves = samples.flatMap(s => s.moves);
  const byOpening = new Map<string, Sample[]>();
  for (const sample of samples) {
    if (!sample.opening) continue;
    const key = sample.opening.eco;
    if (!byOpening.has(key)) byOpening.set(key, []);
    byOpening.get(key)!.push(sample);
  }
  const openings = [...byOpening.values()].map(list => ({
    opening: list[0].opening!, samples: list,
    accuracy: average(list.flatMap(s => s.moves))
  })).sort((a, b) => b.samples.length - a.samples.length || a.accuracy - b.accuracy);
  const comparison = samples.length >= 10 ? {
    recent: average(samples.slice(-5).flatMap(s => s.moves)),
    previous: average(samples.slice(-10, -5).flatMap(s => s.moves))
  } : null;
  const moments = samples.flatMap(sample => sample.moves.filter(missed).map(move => ({ sample, move })))
    .sort((a, b) => b.move.loss - a.move.loss || b.sample.record.date - a.sample.record.date);
  return {
    samples, moments, openings, comparison, decisions: moves.length,
    accuracy: moves.length ? average(moves) : null,
    mistakes: moves.filter(m => m.quality === "mistake").length,
    blunders: moves.filter(m => m.quality === "blunder").length,
    missedMates: moves.filter(m => m.reason === "missed-mate").length,
    allowedMates: moves.filter(m => m.reason === "allows-mate").length
  };
}
