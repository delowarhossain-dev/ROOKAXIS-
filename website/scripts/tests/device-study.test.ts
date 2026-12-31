import assert from "node:assert/strict";
import test from "node:test";
import { Chess, DEFAULT_POSITION, replay } from "../../lib/chess";
import { deviceStudy, previewLine, usesDeviceStudy } from "../../lib/chessmind";
import { filmLessons, lessonStart } from "../../lib/film-lessons";
import { buildCoaching, describeStep } from "../chessmind/knowledge.mjs";
import { legalPv } from "../chessmind/position.mjs";

const signal = new AbortController().signal;
const never = {search:async()=>{throw Error("An engine should not run for this position");}};
const repeat = ["g1f3","g8f6","f3g1","f6g8"];
const queen = lessonStart(filmLessons[0]);
const fourth = lessonStart(filmLessons[1]);

test("only a Pages host without a configured study service runs browser coaching", () => {
  assert.equal(usesDeviceStudy("RookAxis.GitHub.io"),true);
  assert.equal(usesDeviceStudy("rookaxis.github.io","https://service.example/study"),false);
  assert.equal(usesDeviceStudy("rookaxis.github.io","/api/chessmind"),false);
  assert.equal(usesDeviceStudy("rookaxis.github.io.example.com"),false);
  assert.equal(usesDeviceStudy("localhost"),false);
  assert.equal(usesDeviceStudy("chess.example.org"),false);
});

test("all films yield verified SAN with reversible positions and no policy prediction", async () => {
  for (const lesson of filmLessons) {
    const fen = lessonStart(lesson);
    const board = new Chess(fen);
    const expected = new Chess(fen);
    const moves = lesson.san.map(san=>expected.move(san).lan);
    const engine = {search:async()=>({best:moves[0],lines:[{depth:11,cp:99999,mate:lesson.san.length>1?2:1,moves}]})};
    const result = await deviceStudy(board,engine,"en","explain",signal);
    assert.equal(result.fen,fen);
    assert.equal(result.policy,null);
    assert.equal(result.engine.depth,11);
    assert.equal(result.coaching.provider,"verified-rules");
    const line = result.engine.lines[0];
    const path = previewLine(fen,line)!;
    assert.deepEqual(path.map(move=>move.san),lesson.san);
    assert.equal(path[0].before,fen);
    assert.equal(path.at(-1)?.after,expected.fen());
    assert.equal(board.fen(),fen);
    assert.equal(previewLine(fen,{...line,uci:"a1a1"}),null);
    assert.equal(previewLine(fen,{...line,pv:[...line.pv,{uci:"a1a1",san:"fake"}]}),null);
  }
});

test("bilingual coaching identifies the only legal reply and the stalemate alternatives", async () => {
  assert.match(describeStep(queen,"c4f7"),/forces Ke7/);
  assert.match(describeStep(queen,"c4f7","bn"),/একমাত্র|একটিই বৈধ জবাব/);
  assert.match(describeStep(fourth,"f7f8q"),/stalemate/);
  assert.match(describeStep(fourth,"f7f8n","bn"),/কিস্তিমাত.*f8=Q.*স্টেলমেট/);
  assert.equal(describeStep(queen,"a1a8"),"");
  const lines = ["n","q"].map((piece,i)=>({moves:["f7f8"+piece],cp:i?0:99999,depth:8}));
  const engine = {search:async()=>({best:"f7f8n",lines})};
  const plan = await deviceStudy(new Chess(fourth),engine,"bn","plan",signal);
  assert.match(plan.coaching.headline,/পরিকল্পনা/);
  assert.match(plan.coaching.paragraphs.join(" "),/তুলনা করুন/);
  assert.ok(plan.coaching.sources.every(row=>/[\u0980-\u09ff]/.test(row.title)));
  const explain = await deviceStudy(new Chess(fourth),engine,"bn","explain",signal);
  assert.doesNotMatch(explain.coaching.paragraphs.join(" "),/তুলনা করুন/);
});

test("en passant coaching follows the removed pawn and the real checker for either colour", () => {
  const fen = lessonStart(filmLessons.find(v => v.slug === "passing")!);
  const english = describeStep(fen,"e5d6");
  assert.match(english,/exd6# takes the pawn on d5 en passant.*e5 lands on d6.*only on this turn/);
  assert.match(english,/rook on a5 checks the king on h5.*Checkmate/);
  assert.match(describeStep(fen,"e5d6","bn"),/এন পাসাঁ.*d5.*d6.*a5-এর নৌকা h5-এ.*কিস্তিমাত/);
  const black = "8/8/8/6PP/r2Pp2K/8/6k1/8 b - d3 0 23";
  assert.match(describeStep(black,"e4d3"),/pawn on d4 en passant.*rook on a4 checks the king on h4.*Checkmate/);
  const check = describeStep("8/8/8/R2pP2k/8/8/8/7K w - d6 0 25","e5d6");
  assert.match(check,/en passant.*rook on a5 checks the king/);
  assert.doesNotMatch(check,/Checkmate/);
  const quiet = describeStep("7k/8/8/R2pP3/8/8/8/7K w - d6 0 25","e5d6");
  assert.match(quiet,/en passant/);
  assert.doesNotMatch(quiet,/check/i);
  assert.equal(describeStep(fen.replace(" d6 ", " - "),"e5d6"),"");
});

test("castling includes both pieces, the defended escape, and only legal alternatives", () => {
  const fen = lessonStart(filmLessons.find(v => v.slug === "castle")!);
  const text = describeStep(fen,"e1g1");
  assert.match(text,/O-O# castles kingside.*e1 to g1.*h1 to f1.*rook on f1 checks the king on f3/);
  assert.match(text,/Rf1\+.*Black can play Kg2.*king on g1 now guards g2.*Checkmate/);
  assert.match(describeStep(fen,"e1g1","bn"),/কাসলিং.*e1.*g1.*h1.*f1.*Rf1\+.*Kg2.*g2 পাহারা.*কিস্তিমাত/);
  assert.match(describeStep(fen,"h1f1"),/forces Kg2/);
  assert.equal(describeStep(fen.replace(" K ", " - "),"e1g1"),"");
  const black = "r3k3/8/3K4/8/8/8/8/8 b q - 0 1";
  assert.match(describeStep(black,"e8c8"),/O-O-O\+ castles queenside.*e8 to c8.*a8 to d8.*rook on d8 checks the king on d6/);
  assert.doesNotMatch(describeStep(black,"e8c8"),/Checkmate|can play/);
  const quiet = describeStep("4k3/8/8/8/8/8/8/R3K3 w Q - 0 1","e1c1");
  assert.match(quiet,/e1 to c1.*a1 to d1/);
  assert.doesNotMatch(quiet,/check/i);
  const coaching = buildCoaching({fen,lines:[{uci:"e1g1",pv:legalPv(fen,["e1g1"])!}]});
  assert.match(coaching.paragraphs.join(" "),/guards g2/);
  assert.ok(coaching.sources.some(item=>item.id==="mate"));
});

test("the coach explains both attacks, safe king moves and a played double-check mate in both languages",async()=>{
  const fen = lessonStart(filmLessons.find(lesson => lesson.slug === "duet")!);
  const lines = [{uci:"c1b3",pv:legalPv(fen,["c1b3"])!}];
  const text = buildCoaching({fen,lines}).paragraphs.join(" ");
  assert.match(text,/Nb3# gives double check/);
  assert.match(text,/rook on h1/);
  assert.match(text,/knight on b3/);
  assert.match(text,/Only the king can move.*Checkmate.*a2, b2.*b1/);
  assert.equal(text.match(/knight on b3/g)?.length,1);
  assert.match(describeStep(fen,"c1d3"),/forces Rf1/);
  assert.doesNotMatch(describeStep(fen,"c1d3"),/double check/i);
  const bn = describeStep(fen,"c1b3","bn");
  assert.match(bn,/জোড়া চেক.*দুটো চেক.*কিস্তিমাত/);
  assert.match(bn,/h1-এর নৌকা/);
  assert.match(bn,/b3-এর ঘোড়া/);
  const mate = await deviceStudy(replay(fen,["c1b3"]),never,"bn","explain",signal);
  assert.equal(mate.terminal,"checkmate");
  assert.equal(mate.coaching.sources[0].id,"mate");
  assert.match(mate.coaching.paragraphs.join(" "),/জোড়া চেক.*a2, b2.*b1/);
  // Removing White's pawns gives the king two real escapes.
  const escape = describeStep(fen.replace("PP3R2","5R2"),"c1b3");
  assert.match(escape,/double check.*Ka2/);
  assert.match(escape,/Kb2/);
  assert.doesNotMatch(escape,/checkmate/i);
});

test("a mating net uses the actual checker, including a discovered check, and drops opening advice",()=>{
  const fen = "7k/5K2/7B/8/8/8/8/7R w - - 0 1";
  const pv = legalPv(fen,["h6g5"])!;
  assert.equal(pv[0].san,"Bg5#");
  const lines = [{uci:pv[0].uci, pv}];
  const answer = buildCoaching({fen,lines});
  assert.ok(answer.sources.some(item=>item.id==="mate"));
  assert.match(answer.paragraphs.join(" "),/rook on h1 checks the king on h8/);
  assert.doesNotMatch(answer.paragraphs.join(" "),/bishop on g5 checks|develop minor pieces/);
  assert.match(buildCoaching({fen,lines,locale:"bn"}).paragraphs.join(" "),/h1-এর নৌকা h8-এ/);
  const game = new Chess(queen);
  const line = filmLessons[0].san.map(san=>({uci:game.move(san).lan,san}));
  const example = buildCoaching({fen:queen,lines:[{uci:line[0].uci,pv:line}]});
  assert.match(example.paragraphs.join(" "),/knight on d5 checks the king on e7/);
  assert.doesNotMatch(example.paragraphs.join(" "),/develop minor pieces/);
});

test("terminal boards require no worker, with history retained for repetition",async () => {
  const cases = [
    [replay(DEFAULT_POSITION, [...repeat,...repeat]),"repetition"],
    [replay(fourth,["f7f8n"]),"checkmate"],
    [replay(fourth,["f7f8q"]),"stalemate"],
    [new Chess("7k/8/5K2/8/8/8/8/8 w - - 0 1"),"insufficient-material"],
    [new Chess("7k/8/5K2/8/8/8/8/3R4 w - - 100 51"),"fifty-move"]
  ] as const;
  for(const [board,terminal] of cases){
    const result = await deviceStudy(board,never,"bn","explain",signal);
    assert.equal(result.terminal,terminal);
    assert.deepEqual(result.engine.lines,[]);
    assert.match(result.coaching.paragraphs[0],/[\u0980-\u09ff]/);
  }
});

test("corrupt lines and cancelled searches cannot produce a report",async () => {
  const invalid = {search:async()=>({best:"e2e4",lines:[{depth:9,cp:10,moves:["e2e4","e7e4"]}]})};
  assert.equal(legalPv(DEFAULT_POSITION,["e2e4q"]),null);
  await assert.rejects(deviceStudy(new Chess(),invalid,"en","explain",signal),/invalid continuation/);
  const task = new AbortController();
  const slow = {search:async()=>{task.abort();return {best:"e2e4",lines:[]};}};
  await assert.rejects(deviceStudy(new Chess(),slow,"en","explain",task.signal),{name:"AbortError"});
  await assert.rejects(deviceStudy(new Chess(),never,"en","explain",task.signal),{name:"AbortError"});
});
