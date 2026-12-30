import test from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION, replay, type Move } from "../../lib/chess";
import { filmLessons, lessonRecord } from "../../lib/film-lessons";
import { choreography, direct, frameAt, notationFor, point, soundTrack, type Reel } from "../../lib/game-film";
import { mixTrack, sample, sampleRate } from "../../lib/film-foley";
import { gradeMove } from "../../lib/review";

function line(moves: string, fen = DEFAULT_POSITION) {
  const game = new Chess(fen);
  for (const san of moves.split(" ")) game.move(san);
  return game.history({verbose:true});
}

function positions(reel: Reel, seconds: number, reduced = false) {
  return choreography(reel, frameAt(reel, seconds), reduced).map(piece =>
    [piece.color, piece.type, piece.x, piece.z].join("/")).sort();
}
function expected(fen: string) {
  return new Chess(fen).board().flat().filter(p => p !== null).map(piece => {
    const { x, z } = point(piece.square);
    return [piece.color, piece.type, x, z].join("/");
  }).sort();
}
function exact(reel: Reel) {
  assert.deepEqual(positions(reel, -1), expected(reel.shots[0].move.before));
  assert.deepEqual(positions(reel, reel.duration + 1), expected(reel.shots.at(-1)!.move.after));
  for (const shot of [...reel.shots].reverse()) {
    assert.deepEqual(positions(reel, shot.start), expected(shot.move.before));
    assert.deepEqual(positions(reel, shot.land - .01, true), expected(shot.move.before));
    assert.deepEqual(positions(reel, shot.land + .01, true), expected(shot.move.after));
    assert.deepEqual(positions(reel, shot.land + .01), expected(shot.move.after));
    assert.equal(frameAt(reel, shot.land - .01).ply, shot.ply - 1);
    assert.equal(frameAt(reel, shot.land).ply, shot.ply);
  }
}

for (const lesson of filmLessons) test("film study poses match the rules in both directions: " + lesson.slug, () => {
  const game = lessonRecord(lesson);
  const reel = direct(replay(game.start, game.moves).history({verbose:true}));
  exact(reel);
  assert.ok(reel.shots.at(-1)!.check);
  assert.ok(reel.shots.at(-1)!.move.san.endsWith("#"));
  assert.ok(frameAt(reel, 0).intro);
  assert.ok(frameAt(reel, reel.end).outro);
  if (lesson.slug === "fourth") {
    assert.equal(reel.shots[0].move.promotion, "n");
    assert.equal(reel.final.filter(m => m.type === "n").length, 2);
  }
  if (lesson.slug === "passing") {
    assert.deepEqual(reel.shots.map(notationFor), ["24… d5", "25. exd6#"]);
    assert.equal(reel.shots[1].taken, "d5");
    assert.equal(reel.shots[1].move.to, "d6");
    assert.equal(reel.shots[1].move.isEnPassant(), true);
    const clip = direct(reel.shots.map(shot => shot.move), [], 1);
    assert.equal(notationFor(clip.shots[0]), "25. exd6#");
    exact(clip);
  }
});

test("castling animates both rooks and kings with the correct files", () => {
  const reel = direct(line("O-O O-O-O", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 12"));
  exact(reel);
  assert.deepEqual(reel.shots.map(s => s.rook), [{ from: "h1", to: "f1" }, { from: "a8", to: "d8" }]);
  for (const shot of reel.shots) {
    const p = choreography(reel, frameAt(reel, shot.start + shot.span * .5), false);
    assert.ok(p.some(actor => actor.type === "r" && actor.y > 1.5));
  }
});

test("en passant removes the passed pawn and capture-promotions replace both actors", () => {
  const ep = direct(line("e4 a6 e5 d5 exd6"));
  assert.equal(ep.shots.at(-1)?.taken, "d5");
  exact(ep);
  for (const promotion of ["Q","R","B","N"]) {
    const capture = direct(line("axb8=" + promotion, "1r6/P3k3/8/8/8/8/8/4K3 w - - 0 32"));
    assert.equal(capture.shots[0].taken, "b8");
    exact(capture);
  }
});

test("a cut from a Black-to-play position retains move numbers, ply and result boundaries", () => {
  const moves = line("e5 Nf3 d6", "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 37");
  const reel = direct(moves, [], 0, 2);
  assert.deepEqual(reel.shots.map(notationFor), ["37… e5", "38. Nf3"]);
  assert.equal(reel.complete, false);
  const end = direct(moves, [], 2);
  assert.equal(end.complete, true);
  assert.equal(frameAt(end, 0).ply, 2);
  assert.equal(frameAt(end, end.duration).ply, 3);
  assert.equal(notationFor(end.shots[0]), "38… d6");
  exact(end);
  for (const [a,b] of [[0,0],[-1,2],[0,4],[1.5,3],[2,1]]) assert.throws(() => direct(moves, [], a, b));
  assert.throws(() => direct([]));
});

test("film annotations belong to the actual ply even after trimming", () => {
  const moves = line("e4 e5 Nf3 d6");
  const grade = (m: Move, index: number) => {
    const best = {cp:0, moves:[m.lan], depth:15};
    return gradeMove(m,[best],best,index+1);
  };
  const grades = moves.map(grade);
  assert.equal(direct(moves, grades, 2).shots[0].grade, grades[2]);
  for (const wrong of [{ply:1}, {san:"Nf6"}, {uci:"f3e5"}, {color:"b" as const}]) {
    const other = [...grades];
    other[2] = { ...grades[2], ...wrong };
    assert.equal(direct(moves, other, 2).shots[0].grade, undefined);
  }
  assert.ok(direct(moves).shots.every(s => !s.grade));
});

test("the sound mix is stereo, stays bounded, mirrors the camera and lands on the same frames", () => {
  const reel = direct(line("f3 e5 g4 Qh4#"));
  const hits = soundTrack(reel);
  assert.deepEqual(hits.map(h => h.time), hits.map(h => h.time).sort((a,b) => a - b));
  assert.deepEqual(hits.filter(h => h.kind === "wood").map(h => h.time), reel.shots.map(s => s.land));
  assert.ok(hits.some(h => h.kind === "check"));
  const [l, r] = mixTrack(hits, reel.duration, 2);
  const reverse = mixTrack(soundTrack(reel, true), reel.duration, 2);
  assert.equal(l.length, Math.ceil(sampleRate * reel.duration / 2));
  assert.deepEqual(l, reverse[1]);
  assert.deepEqual(r, reverse[0]);
  assert.ok(l.some((v,i) => Math.abs(v - r[i]) > .01));
  for (const values of [l,r]) assert.ok(values.every(v => Math.abs(v) <= 1));
  for (const speed of [.5,1,1.5,2]) {
    const [first] = mixTrack([{ kind:"wood", time:1, pan:-1 }], 2, speed);
    const start = Math.round(sampleRate / speed);
    assert.ok(sample("wood").every((v, i) => first[start + i] === v));
    assert.ok(first.subarray(0,start).every(v => v === 0));
  }
});
