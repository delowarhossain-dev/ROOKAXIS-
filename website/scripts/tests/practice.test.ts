import test from "node:test";
import assert from "node:assert/strict";
import { Chess, replay, verdict } from "../../lib/chess";
import { openSync, readSync, readFileSync, closeSync } from "node:fs";
import { chapterAt, filmClock, filmFiles, filmLink, filmOrder, films, filmStudy, linkedFilm, nextUnsolved } from "../../lib/films";
import { filmLessons, lessonRecord, lessonStart } from "../../lib/film-lessons";
import { gradeMove } from "../../lib/review";
import { mergeRetries, readRetries, RETRY_LIMIT, retryKey, reviewedPositions, scheduleRetry, tryRetry } from "../../lib/retries";

test("every film starts at the playable handoff and ends in an actual checkmate", () => {
  for (const lesson of filmLessons) {
    const record = lessonRecord(lesson);
    const handoff = lessonStart(lesson);
    assert.equal(replay(record.start, record.moves, lesson.leadIn.length).fen(), handoff);
    const board = new Chess(handoff);
    const player = board.turn();
    assert.equal(record.side, player);
    assert.equal(lesson.prompts.length, Math.ceil(lesson.san.length / 2));
    assert.equal(lesson.clues.length, lesson.prompts.length);
    for (const san of lesson.san) {
      if (board.turn() !== player) assert.deepEqual(board.moves(), [san]);
      board.move(san, {strict: true});
    }
    assert.deepEqual(verdict(board), {reason: "mate", winner: player});
    assert.deepEqual(record.ended, verdict(board));
    assert.equal(replay(record.start, record.moves).fen(), board.fen());
  }
});

test("the fourth choice has one unique mate and three stalemating promotions", () => {
  const start = lessonStart(filmLessons[1]);
  assert.deepEqual(new Chess(start).moves().filter(san => san.endsWith("#")), ["f8=N#"]);
  for (const piece of ["Q", "R", "B"]) {
    const game = new Chess(start);
    game.move("f8=" + piece, {strict: true});
    assert.equal(game.isStalemate(), true);
  }
});

test("the vanishing pawn preserves the one-turn capture right and the only mate", () => {
  const lesson = filmLessons.find(({slug}) => slug === "passing")!;
  const handoff = lessonStart(lesson);
  assert.equal(handoff, "8/6K1/8/R2pP2k/6pp/8/8/8 w - d6 0 25");
  const board = new Chess(handoff);
  assert.deepEqual(board.moves().filter(san => san.endsWith("#")), ["exd6#"]);
  assert.equal(board.move(lesson.san[0], { strict: true }).isEnPassant(), true);
  assert.equal(board.get("d5"), undefined);
  assert.equal(board.get("e5"), undefined);
  assert.deepEqual(board.get("d6"), {type:"p",color:"w"});
  assert.deepEqual(board.attackers("h5","w"), ["a5"]);
  assert.equal(board.isCheckmate(), true);
  board.undo();
  assert.equal(board.fen(), handoff);
  assert.ok(!new Chess(handoff.replace(" d6 ", " - ")).moves().some(san => san.startsWith("exd6")));
  board.move("Ra4"); board.move("g3");
  assert.equal(board.fen().split(" ")[3], "-");
  assert.ok(!board.moves().some(san => san.startsWith("exd6")));
});

test("the last exit has two checks, a single escape after Rf1+ and a unique castling mate", () => {
  const lesson = filmLessons.find(({slug}) => slug === "castle")!;
  const fen = lessonStart(lesson);
  const board = new Chess(fen);
  assert.deepEqual(board.moves().filter(san => /[+#]$/.test(san)).sort(), ["O-O#", "Rf1+"]);
  const [trial, defence] = lesson.alternative!.san;
  assert.equal(board.move(trial,{strict:true}).lan, "h1f1");
  assert.deepEqual(board.moves(), [defence]);
  assert.equal(board.move(defence,{strict:true}).lan, "f3g2");
  assert.equal(board.isGameOver(), false);
  board.undo(); board.undo();
  assert.equal(board.fen(), fen);
  assert.equal(board.move(lesson.san[0], {strict:true}).lan, "e1g1");
  assert.deepEqual(board.get("g1"), {type:"k",color:"w"});
  assert.deepEqual(board.get("f1"), {type:"r",color:"w"});
  assert.deepEqual(board.attackers("f3","w"), ["f1"]);
  assert.deepEqual(board.attackers("g2","w"), ["g1"]);
  assert.deepEqual(board.attackers("e2","w"), ["c1"]);
  assert.equal(board.isCheckmate(),true);
  const noRight = new Chess(fen.replace(" K ", " - "));
  assert.deepEqual(noRight.moves().filter(san => /[+#]$/.test(san)), ["Rf1+"]);
});

test("counterpoint hands over to Black, distinguishes a forced mate in two from double-check mate", () => {
  const lesson = filmLessons.find(({slug}) => slug === "duet")!;
  const start = lessonStart(lesson);
  assert.equal(start, "8/8/8/4k3/8/8/PP3R2/K1n4r b - - 0 29");
  const board = new Chess(start);
  assert.deepEqual(board.moves().filter(san => san.endsWith("#")), ["Nb3#"]);
  const [trial, defence] = lesson.alternative!.san;
  assert.equal(board.move(trial, {strict:true}).lan,"c1d3");
  assert.deepEqual(board.attackers("a1","b"),["h1"]);
  assert.deepEqual(board.moves(), [defence]);
  assert.equal(board.move(defence, {strict:true}).lan,"f2f1");
  assert.equal(board.isGameOver(),false);
  board.move("Rxf1#", {strict:true});
  assert.equal(board.isCheckmate(),true);
  board.load(start);
  assert.equal(board.move(lesson.san[0], {strict:true}).lan,"c1b3");
  assert.deepEqual(board.attackers("a1","b").sort(), ["b3","h1"]);
  assert.deepEqual(board.attackers("b1","b"),["h1"]);
  assert.equal(board.isCheckmate(), true);
  assert.equal(lessonRecord(lesson).side, "b");
});

test("each film and chapter leads back to the corresponding study", () => {
  const edit = JSON.parse(readFileSync("scripts/art/cinema/beats.json", "utf8"));
  assert.deepEqual(filmOrder, filmLessons.map(lesson => lesson.slug));
  assert.equal(linkedFilm("?film=missing"), filmOrder[0]);
  assert.equal(filmClock(84.9), "01:24");
  assert.equal(filmClock(-2), "00:00");
  for (const [index, id] of filmOrder.entries()) {
    const film = films[id];
    assert.equal(film.lesson, index + 3);
    assert.deepEqual(film.title, filmLessons[index].title);
    assert.equal(filmStudy(id), "?mode=training&n=" + (index + 3) + "&board=studio");
    const link = new URL(filmLink(id), "https://example.org/");
    assert.equal(link.hash, "#film");
    assert.equal(linkedFilm(link.search), id);
    if (id !== "square") assert.equal(film.seconds, edit[id].duration);
    const question = chapterAt(film, film.decision);
    assert.ok(film.decision - question.at >= 1, id + " must show the question before stopping");
    assert.ok(film.reveal - film.decision >= 1, id + " must leave room before revealing the answer");
    assert.ok(film.reveal < film.seconds);
    if (id !== "square") {
      const cuts = edit[id].cuts;
      assert.ok(edit[id].paper.includes(question.at));
      assert.equal(cuts[cuts.indexOf(question.at) + 1], film.reveal);
    } else assert.equal(film.chapters[1].at, film.reveal);
    assert.equal(film.chapters[0].at, 0);
    for (const [i, chapter] of film.chapters.entries()) {
      assert.ok(chapter.at < film.seconds);
      assert.equal(chapterAt(film, chapter.at), chapter);
      if (i > 0) assert.equal(chapterAt(film, chapter.at - 0.001), film.chapters[i - 1]);
      if (id !== "square") assert.ok(edit[id].cuts.includes(chapter.at));
    }
  }
});

test("continue skips solved boards, wraps at the end, and never points to the current one", () => {
  assert.equal(nextUnsolved("queen", ["fourth", "square"]), "passing");
  assert.equal(nextUnsolved(filmOrder.at(-1)!, ["queen"]), "fourth");
  assert.equal(nextUnsolved("queen", filmOrder.slice(1)), undefined);
  assert.equal(nextUnsolved("passing", filmOrder), undefined);
});

function fileHeader(path: string) {
  const buffer = Buffer.alloc(12);
  const fd = openSync("public" + path, "r");
  try { assert.equal(readSync(fd, buffer), buffer.length); }
  finally { closeSync(fd); }
  return buffer.toString("ascii");
}

test("every cut includes a movie, poster and synchronised caption tracks within its runtime", () => {
  const milliseconds = (stamp: string) => stamp.split(":").reduce((total, n) => total * 60 + Number(n), 0) * 1000;
  for (const id of filmOrder) {
    for (const portrait of [false, true]) {
      const files = filmFiles(id, portrait);
      assert.equal(fileHeader(files.movie).slice(4, 8), "ftyp");
      assert.equal(fileHeader(files.poster).slice(8), "WEBP");
      assert.equal(fileHeader(files.still).slice(8), "WEBP");
    }
    const tracks = ["en", "bn"].map(lang => {
      const raw = readFileSync("public" + filmFiles(id, false).captions + "-" + lang + ".vtt", "utf8");
      if (lang === "bn") assert.match(raw, /[\u0980-\u09ff]/);
      const [header, ...cues] = raw.trim().split(/\r?\n\r?\n/);
      assert.equal(header, "WEBVTT");
      assert.ok(cues.length >= films[id].chapters.length);
      let end = 0;
      return cues.map(cue => {
        const [time, ...body] = cue.split(/\r?\n/);
        const [start, next] = time.split(" --> ").map(milliseconds);
        assert.ok(body.join("").trim());
        assert.ok(start >= end && next > start && next <= films[id].seconds * 1000, id + " " + time);
        end = next;
        return time;
      });
    });
    assert.deepEqual(tracks[0], tracks[1]);
  }
});

const game = new Chess();
const moves = ["f3", "e5", "g4"].map(m => game.move(m));
const grade = (index: number, best: string[], loss: number) => gradeMove(moves[index],
  [{ depth: 14, cp: 0, moves: best }],
  { depth: 14, cp: loss, moves: [moves[index].lan] }, index + 1);
const grades = [grade(0, ["e2e4", "e7e5"], -140), grade(1, ["c7c5"], 180), grade(2, ["e2e4"], -480)];
const positions = reviewedPositions(grades, moves);

test("review practice follows the mover, stores only legal alternatives, and starts before the miss", () => {
  assert.equal(positions.length, 3);
  assert.equal(reviewedPositions(grades, moves, "w").length, 2);
  assert.deepEqual(reviewedPositions(grades, moves, "b"), [positions[1]]);
  assert.equal(positions[1].fen, moves[1].before);
  assert.equal(tryRetry(positions[1], "c7c5").accepted, true);
  assert.equal(tryRetry(positions[1], "e7e5").accepted, false);
  assert.deepEqual(reviewedPositions([grade(0, ["e2e4"], -3), grade(1, ["c7c4"], 480)], moves), []);
  assert.deepEqual(reviewedPositions(grades, []), []);
});

test("malformed stored positions, illegal continuations, scores and duplicates cannot enter practice", () => {
  const v = positions[0];
  assert.deepEqual(readRetries({}), []);
  assert.deepEqual(readRetries([null, 1, {}, {...v, fen: "invalid"}, {...v, played:"f2f8"},
    {...v, line: ["e2e4","e2e3"]}, {...v, stage: 6}, {...v, clean: 1}, {...v, due: -1},
    {...v, line: [v.played]}, v, v]), [v]);
  assert.equal(retryKey(v.fen), retryKey(v.fen.replace(/1$/, "25")));
  assert.notEqual(retryKey(v.fen), retryKey(v.fen.replace("0 1", "99 1")));
});

test("re-importing the same game preserves progress and never evicts unrelated positions", () => {
  const saved = scheduleRetry(positions[0], true, 100);
  const next = mergeRetries([saved], [...positions, ...positions]);
  assert.equal(next.length, 3);
  assert.deepEqual(next[0], saved);
  const full = Array.from({ length: RETRY_LIMIT }, (_, i) => ({...saved, fen:saved.fen.replace("0 1", i + " 1")}));
  assert.deepEqual(mergeRetries(full, [positions[1]]), full);
});

test("only clean due solves advance intervals, a miss resets them, early repeats do not delay the next review", () => {
  let item = positions[0];
  for (const days of [1, 3, 7, 14, 30, 30]) {
    const before = item.due;
    item = scheduleRetry(item, true, before);
    assert.equal(item.due, before + days * 86400000);
    assert.equal(scheduleRetry(item, true, before + 1).due, item.due);
  }
  assert.equal(item.stage, 5);
  const guided = scheduleRetry(item, false, item.due);
  assert.equal(guided.stage, 0);
  assert.equal(guided.due, item.due + 600000);
  assert.equal(guided.clean, 6);
  assert.equal(guided.attempts, 7);
});

test("underpromotions keep their piece and any immediate alternative mate counts", () => {
  const item = { ...positions[0], fen: filmLessons[1].start, line: ["f7f8n"], played: "f7f8q" };
  assert.deepEqual(readRetries([item]), [item]);
  assert.equal(tryRetry(item, "f7f8n").accepted, true);
  assert.equal(tryRetry(item, "f7f8q").accepted, false);
  const another = { ...item, fen:"8/5PBk/4BK2/8/8/8/8/8 w - - 0 1" };
  assert.equal(tryRetry(another, "e6f5").accepted, true);
});
