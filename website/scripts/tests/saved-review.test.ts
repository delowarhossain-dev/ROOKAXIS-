import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION, importGame, replay } from "../../lib/chess";
import { endVariation, type Variation } from "../../lib/engine";
import { defaultPerspective, insights, moveLabel } from "../../lib/insights";
import { clocks, makeMatch, type RecordGame } from "../../lib/match";
import { gradeMove, type ReviewUpdate } from "../../lib/review";
import { reviewedPositions } from "../../lib/retries";
import { captureReview, restoreReview, validReview, type LibraryGame } from "../../lib/saved-review";
import {
  openSavedGame, readArchive, readLibrary, readStore, removeGame, REPORT_LIMIT, saveFinishRecall, saveGame, saveReview, writeStore
} from "../../lib/storage";

const memory = new Map<string, string>();
let limit = Infinity;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem(key: string, value: string) {
    if (value.length > limit) throw Error("Storage full");
    memory.set(key, value);
  },
  removeItem: (key: string) => memory.delete(key)
}});
beforeEach(() => { memory.clear(); limit = Infinity; });
const variation = (cp: number, ...moves: string[]): Variation => ({ depth: 15, cp, moves });
const record: RecordGame = { ...importGame("1. f3 e5 2. g4 Qh4#"), id: "fool", kind: "bot", side: "w", date: 1000 };
const history = replay(record.start, record.moves).history({ verbose: true });
const rows: Variation[] = [
  variation(30, "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"),
  variation(-100, "e7e5"), variation(-100, "e2e4"),
  { ...variation(-99999, "d8h4"), mate: -1 },
  { depth: 0, cp: -100000, moves: [] }
];
const played = [variation(-100, "f2f3"), rows[1], { ...variation(-99999, "g2g4"), mate: -1 }, rows[3]];
const result: ReviewUpdate = { rows, grades: history.map((move, i) => gradeMove(move, [rows[i]], played[i], i + 1)) };
const original = captureReview(record, result)!;
const restore = () => openSavedGame(record).result;

test("finish progress survives report refresh, follows its games and cannot resurrect a deleted entry", () => {
  const recall = { due: 600012, stage: 0, clean: 0, attempts: 1 };
  const duplicate = { ...record, id: "second" };
  assert.ok(saveGame(record) && saveGame(duplicate));
  assert.equal(saveReview(record, result), "saved");
  assert.ok(saveFinishRecall([record, duplicate], recall));
  assert.ok(readLibrary().every(item => item.finishRecall?.due === recall.due));
  assert.ok(saveGame(record));
  assert.equal(saveReview(record, result), "saved");
  assert.deepEqual(readLibrary()[0].finishRecall, recall);
  assert.ok(restore());
  assert.equal("finishRecall" in readArchive()[0], false);
  limit = 0;
  assert.equal(saveFinishRecall([record], { ...recall, attempts: 2 }), false);
  assert.deepEqual(readLibrary()[0].finishRecall, recall);
  assert.ok(restore());
  limit = Infinity;
  assert.ok(removeGame(record.id));
  assert.equal(saveFinishRecall([record], recall), false);
  assert.equal(readLibrary().length, 1);
  assert.ok(saveGame({ ...duplicate, moves: ["d2d4"], ended: null }));
  assert.equal(readLibrary()[0].finishRecall, undefined);
  assert.equal(saveFinishRecall([duplicate], recall), false);
});

test("only complete reviews attach, and re-saving the finished match retains all classifications and retries", () => {
  assert.equal(saveReview(record, result), "unsaved");
  assert.deepEqual(readLibrary(), []);
  assert.ok(saveGame(record));
  assert.equal(saveReview(record, result), "saved");
  const first = restore()!;
  assert.equal(first.rows.length, 5);
  assert.equal(first.grades[2].reason, "allows-mate");
  assert.equal(first.grades[2].quality, "blunder");
  assert.equal(first.grades[0].before.moves.length, 5);
  assert.deepEqual(first.grades.map(g => g.accuracy), result.grades.map(g => g.accuracy));
  assert.deepEqual(reviewedPositions(first.grades, history), reviewedPositions(result.grades, history));
  assert.equal(saveReview(record, { grades: result.grades.slice(0, 1), rows: rows.slice(0, 2) }), "failed");
  assert.ok(saveGame({ ...record, white: "New name" }));
  assert.deepEqual(restore(), first);
  assert.equal(readArchive()[0].white, "New name");
  assert.ok(!("report" in readArchive()[0]));
  assert.ok(!JSON.stringify(original).includes("New name"));
});

test("a changed start, different moves, corrupt score, malformed PV or out of date report cannot restore", () => {
  assert.ok(restoreReview(record, original));
  assert.equal(validReview({ ...record, start: record.start.replace(" 0 1", " 0 2") }, original), false);
  for (const bad of [null, { ...original, version: 2 }, { ...original, last: null }, { ...original, turns: [{}] },
    { ...original, turns: [null, ...original.turns.slice(1)] }, { ...original, turns: original.turns.slice(1) }]) {
    assert.equal(restoreReview(record, bad), undefined);
  }
  for (const change of [
    { top: [10, Infinity, null, ["e2e4"]] }, { top: [12, 10, null, ["e2e4", "a1h8"]] },
    { played: [10, 100, null, ["a2a4"]] }, { san: "Nf3" }, { offered: -1 },
    { second: [15, 30, null, ["g8h6"]] }, { forced: "yes" }, { forced: true }, { offered: 3 }
  ]) {
    const bad = { ...original, turns: [{ ...original.turns[0], ...change }, ...original.turns.slice(1)] };
    assert.equal(restoreReview(record, bad), undefined);
  }
  saveGame(record); saveReview(record, result);
  const replacement = { ...record, moves: ["e2e4"] };
  saveGame(replacement);
  assert.deepEqual(openSavedGame(replacement), { saved: true, result: undefined });
  assert.equal(saveReview(record, result), "unsaved");
  assert.equal(readLibrary()[0].report, undefined);
});

test("deletion clears its finished board, leaves unrelated positions and an active game alone", () => {
  const match = makeMatch({ side: "w", bot: true, timing: clocks[0], level: 1 }, 1000);
  saveGame(record); saveReview(record, result);
  writeStore("match", { ...match, ...record });
  writeStore("retries", ["keep"]);
  assert.ok(removeGame(record.id));
  assert.equal(readStore("match", null), null);
  assert.deepEqual(readStore("retries", []), ["keep"]);
  assert.deepEqual(readLibrary(), []);
  for (const other of [match, { ...match, id: record.id }]) {
    saveGame(other); writeStore("match", other);
    assert.ok(removeGame(other.id));
    assert.deepEqual(readStore("match", null), other);
  }
});

test("reports are bounded independently of games and a full store preserves old results", () => {
  for (let i = 0; i < REPORT_LIMIT + 2; i++) {
    const game = { ...record, id: String(i) };
    assert.ok(saveGame(game));
    assert.equal(saveReview(game, result), "saved");
  }
  const all = readLibrary();
  assert.equal(all.length, REPORT_LIMIT + 2);
  assert.equal(all.filter(g => g.report).length, REPORT_LIMIT);
  assert.equal(all.at(-1)?.report, undefined);
  const prior = readStore("games", []);
  limit = 10;
  assert.equal(saveReview(all[0], result), "failed");
  assert.deepEqual(readStore("games", []), prior);
  limit = JSON.stringify([...readArchive(), record]).length + 80;
  assert.ok(saveGame(record));
  assert.deepEqual(readArchive()[0].moves, record.moves);
  assert.equal(readArchive().length, REPORT_LIMIT + 3);
});

function topGame(start: string, san: string[], id: string): LibraryGame {
  const game = new Chess(start);
  const history = san.map(m => game.move(m));
  const record: RecordGame = {
    id, kind: "study", date: 2500, white: "A", black: "B", start, moves: history.map(m => m.lan), ended: null
  };
  const rows = history.map(m => variation(20, m.lan));
  rows.push(endVariation(game) || variation(10, game.moves({ verbose: true })[0].lan));
  const grades = history.map((m, i) => gradeMove(m, [rows[i]], rows[i], i + 1));
  return { ...record, report: captureReview(record, { grades, rows }) };
}

test("a forced reply has no accuracy, Black FENs preserve move numbers, and a custom start cannot invent an opening", () => {
  const forced = topGame("r4rQk/6pp/7N/8/8/8/6PP/6K1 b - - 0 26", ["Rxg8", "Nf7#"], "forced");
  const restored = restoreReview(forced, forced.report)!;
  assert.equal(restored.grades[0].quality, "forced");
  assert.equal(moveLabel(forced, restored.grades[0]), "26… Rxg8");
  assert.equal(moveLabel(forced, restored.grades[1]), "27. Nf7#");
  assert.equal(insights([forced], "b").accuracy, null);
  assert.equal(insights([forced], "w").accuracy, 100);
  assert.equal(insights([forced], "w").openings.length, 0);
  const blackGame = { ...forced, kind: "bot" as const, ended: { winner: "w", reason: "mate" } as const };
  assert.equal(defaultPerspective([{ ...blackGame, side: "b" }]), "w");
  assert.equal(defaultPerspective([{ ...blackGame, side: "w" }]), "mine");
  assert.equal(defaultPerspective([]), "mine");
  const opening = topGame(DEFAULT_POSITION, ["e4", "e5", "Nf3", "d6"], "opening");
  assert.equal(insights([opening], "w").openings[0].opening.eco, "C41");
  assert.equal(insights([opening], "mine").decisions, 0);
});

test("trends use real decisions sorted by game date, known sides only, with separate mate counts", () => {
  const games: LibraryGame[] = Array.from({ length: 10 }, (_, i) => ({
    ...record, id: String(i), report: original, date: i + 1, side: i >= 5 ? "b" : "w"
  }));
  const review = insights([...games].reverse(), "mine");
  assert.equal(review.samples[0].record.date, 1);
  assert.equal(review.decisions, 20);
  assert.equal(review.comparison?.recent, 100);
  assert.ok(review.comparison!.previous < 70);
  assert.equal(review.blunders, 5);
  assert.equal(review.allowedMates, 5);
  assert.equal(review.missedMates, 0);
  assert.equal(review.moments[0].move.ply, 3);
  assert.equal(insights(games.slice(0, 9), "mine").comparison, null);
  for (const extra of [{ kind: "local" }, { kind: "study" }, { side: undefined }, { ended: null }] as const) {
    const game = { ...games[0], ...extra };
    assert.equal(insights([game], "mine").accuracy, null);
    assert.equal(insights([game], "w").decisions, 2);
  }
});
