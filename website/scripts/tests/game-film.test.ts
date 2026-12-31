import test from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION, replay, verdict, type Move } from "../../lib/chess";
import { filmLessons, lessonRecord } from "../../lib/film-lessons";
import {
  checkHold, choreography, direct, exitHold, frameAt, notationFor, point, retimeFilm,
  soundTrack, withExplanation, withQuestion, type Reel
} from "../../lib/game-film";
import { findFinish, tryFinish } from "../../lib/finish";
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

for (const study of filmLessons) test("the last move makes a playable puzzle without changing the record: " + study.slug, () => {
  const record = lessonRecord(study);
  const original = JSON.stringify(record);
  const moves = replay(record.start, record.moves).history({verbose:true});
  const last = moves.at(-1)!;
  const puzzle = findFinish(last, record.ended)!;
  assert.equal(puzzle.fen, last.before);
  assert.equal(puzzle.number, Number(last.before.split(" ")[5]));
  const correct = tryFinish(puzzle, last.lan)!;
  assert.ok(correct.mate && correct.original);
  assert.equal(correct.move.after, last.after);
  assert.equal(correct.reply, undefined);
  const net = correct.net!;
  assert.ok(net.checks.length);
  assert.ok(net.exits.every(exit => exit.blocked !== !!exit.guards.length));
  assert.equal(new Set(net.exits.map(exit => exit.square)).size, net.exits.length);
  if (study.slug === "passing") {
    assert.ok(correct.move.isEnPassant());
    assert.deepEqual(net.checks, ["a5"]);
    assert.ok(net.exits.find(e => e.square === "g4")?.blocked);
  }
  if (study.slug === "castle") {
    const alternative = tryFinish(puzzle, "h1f1")!;
    assert.equal(alternative.move.san, "Rf1+");
    assert.equal(alternative.check, true);
    assert.equal(alternative.mate, false);
    assert.equal(alternative.reply?.san, "Kg2");
    assert.equal(alternative.reply?.before, alternative.move.after);
    assert.deepEqual(net.checks, ["f1"]);
    for (const [square, guard] of [["g2","g1"],["e2","c1"],["f4","f1"]]) {
      // For f4 the king on f3 must not hide the rook's line of attack.
      assert.deepEqual(net.exits.find(e => e.square === square)?.guards, [guard]);
    }
  }
  if (study.slug === "fourth") {
    for (const option of ["q","r","b"]) {
      const wrong = tryFinish(puzzle, "f7f8" + option)!;
      assert.equal(wrong.end?.reason, "stalemate");
      assert.equal(wrong.mate, false);
      assert.equal(wrong.reply, undefined);
    }
    assert.equal(tryFinish(puzzle, "f7f8"), undefined);
  }
  assert.equal(tryFinish(puzzle, last.lan)?.move.after, last.after);
  assert.equal(JSON.stringify(record), original);
});

test("a single recorded finish can accept different mates from a custom starting position", () => {
  const last = line("Qg7#", "7k/8/5KQ1/8/8/8/8/R7 w - - 0 99")[0];
  const puzzle = findFinish(last, verdict(new Chess(last.after)))!;
  for (const uci of ["a1a8", "a1h1"]) {
    const other = tryFinish(puzzle, uci)!;
    assert.ok(other.mate && !other.original);
    assert.notEqual(other.move.after, last.after);
    assert.equal(other.net?.exits.length, 3);
  }
  assert.equal(puzzle.number, 99);
  assert.equal(puzzle.played.san, "Qg7#");
  for (const invalid of ["a1a8q","g6g6","a1a0","Qh4","h8h7",""]) assert.equal(tryFinish(puzzle, invalid), undefined);
});

test("a recorded result alone cannot make a puzzle, including after resignation", () => {
  const moves = line("f3 e5 g4 Qh4#");
  const last = moves.at(-1)!;
  const result = verdict(new Chess(last.after))!;
  assert.equal(findFinish(last, result)?.played.color, "b");
  assert.equal(findFinish(last, null), undefined);
  assert.equal(findFinish(last, {winner:"w",reason:"mate"}), undefined);
  assert.equal(findFinish(last, {winner:"b",reason:"resign"}), undefined);
  assert.equal(findFinish(moves[1], result), undefined);
  assert.equal(findFinish(undefined, result), undefined);
  for (const change of [{before:"invalid"}, {lan:"a7a6"}, {after:moves[1].after}]) {
    assert.equal(findFinish(Object.assign({},last,change), result), undefined);
  }
});

test("puzzle edits pause on the exact pre-mate board at every speed, with one tick per real second", () => {
  const moves = line("f3 e5 g4 Qh4#");
  for (const from of [0,1,3]) for (const speed of [.5, 1, 1.5, 2]) for (const seconds of [5, 10] as const) {
    const plain = direct(moves, [], from);
    const end = plain.shots.at(-1)!;
    const reel = withQuestion(plain, seconds, speed);
    const cue = reel.question!;
    const answer = reel.shots.at(-1)!;
    const near = (v: number, expected: number) => assert.ok(Math.abs(v - expected) < 1e-8);
    assert.equal(end.start, cue.start);
    assert.equal(plain.question, undefined);
    near((reel.duration - plain.duration) / speed, seconds);
    near((answer.land - end.land) / speed, seconds);
    const intro = frameAt(reel, 0);
    assert.equal(intro.intro, true);
    assert.equal(intro.ply, from);
    assert.equal(frameAt(reel, cue.start - .01).intro, from === 3);
    assert.equal(frameAt(reel, cue.start - .01).question, false);
    const hits = soundTrack(reel);
    const ticks = hits.filter(hit => hit.kind === "tick");
    assert.equal(ticks.length, seconds);
    assert.ok(hits.filter(hit => hit.time >= cue.start && hit.time < answer.start).every(hit => hit.kind === "tick"));
    ticks.forEach((tick, i) => {
      near((tick.time - cue.start) / speed, i);
      const frame = frameAt(reel, tick.time);
      assert.ok(frame.question && !frame.intro && !frame.outro);
      assert.equal(frame.ply, 3);
      assert.equal(frame.shot.move.color, "b");
      assert.equal(frame.remaining, seconds - i);
      assert.deepEqual(positions(reel, tick.time), expected(end.move.before));
      assert.deepEqual(positions(reel, tick.time + speed * .99, true), expected(end.move.before));
    });
    assert.equal(frameAt(reel, answer.start - .001).remaining, 1);
    assert.equal(frameAt(reel, answer.start).question, false);
    assert.equal(frameAt(reel, answer.start).remaining, 0);
    assert.equal(notationFor(answer), "2… Qh4#");
    exact(reel);
    assert.throws(() => withQuestion(reel, seconds, speed));
  }
  assert.ok(sample("tick").some(value => Math.abs(value) > .01));
  assert.throws(() => withQuestion(direct(moves, [], 0, 3), 10, 1));
  assert.throws(() => withQuestion(direct(moves.slice(0, 3)), 5, 1));
  assert.throws(() => withQuestion(direct(moves), 10, 0));
});

test("a final diagram preserves the mating position, checker paths and score at every speed", () => {
  for (const lesson of filmLessons) {
    const game = lessonRecord(lesson);
    const moves = replay(game.start, game.moves).history({ verbose: true });
    const plain = direct(moves);
    for (const speed of [.5, 1, 1.5, 2]) {
      const reel = withExplanation(plain, speed);
      assert.equal(plain.diagram, undefined);
      assert.equal(reel.end, plain.end);
      assert.ok(Math.abs((reel.duration - plain.duration) / speed - 6) < 1e-8);
      const { net, span } = reel.diagram!;
      assert.equal(frameAt(reel, reel.end - .001).diagram, undefined);
      for (const fraction of [0, checkHold, exitHold, .999]) {
        const time = reel.end + span * fraction;
        const frame = frameAt(reel, time);
        assert.equal(frame.ply, moves.length);
        assert.equal(frame.diagram, net);
        for (const fixed of [true, false]) assert.deepEqual(positions(reel, time, fixed), expected(moves.at(-1)!.after));
      }
      const score = frameAt(reel, reel.end + span);
      assert.equal(score.diagram, undefined);
      assert.equal(score.beat, 0);
      assert.ok(score.outro);
      const sounds = soundTrack(reel).filter(effect => effect.time >= reel.end);
      assert.equal(sounds.filter(hit => hit.kind === "check").length, net.checks.length);
      assert.equal(sounds.filter(hit => hit.kind === "tick").length, net.exits.length);
      assert.deepEqual(sounds, [...sounds].sort((a,b) => a.time - b.time));
      if (lesson.slug === "duet") {
        assert.deepEqual(net.checks.slice().sort(), ["b3", "h1"]);
        assert.deepEqual(net.exits.filter(e => e.blocked).map(e => e.square), ["a2", "b2"]);
        assert.deepEqual(net.exits.find(e => e.square === "b1")?.guards, ["h1"]);
      }
    }
  }
  const moves = line("f3 e5 g4 Qh4#");
  assert.throws(() => withExplanation(direct(moves, [], 0, 3), 1));
  assert.throws(() => withExplanation(direct(moves.slice(0, 3)), 1));
  for (const invalid of [0, Infinity, -1, NaN]) assert.throws(() => withExplanation(direct(moves), invalid));
  const once = withExplanation(direct(moves), 1);
  assert.throws(() => withExplanation(once, 1));
  assert.throws(() => withQuestion(once, 10, 1));
});

test("changing speed keeps countdown, answer, explanation and result on the same frame", () => {
  const plain = direct(line("f3 e5 g4 Qh4#"));
  for (const countdown of [false, true]) for (const explain of [false, true]) {
    const edit = (speed: number) => {
      const reel = countdown ? withQuestion(plain, 10, speed) : plain;
      return explain ? withExplanation(reel, speed) : reel;
    };
    for (const speed of [.5, 1, 1.5, 2]) for (const next of [.5, 1, 1.5, 2]) {
      const a = edit(speed), b = edit(next);
      for (const time of [0, 3, a.shots.at(-1)!.land + .17, a.duration - 1.7, a.duration,
          ...(a.question ? [a.question.start + 3.05 * speed] : []),
          ...(a.diagram ? [a.end + 1.8 * speed, a.end + 4.85 * speed] : [])]) {
        const frame = frameAt(a, time), after = frameAt(b, retimeFilm(a, time, speed, next));
        assert.equal(after.ply, frame.ply);
        assert.equal(after.remaining, frame.remaining);
        assert.deepEqual(after.diagram, frame.diagram);
        assert.ok(Math.abs(after.beat - frame.beat) < 1e-8);
      }
    }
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
