// Build a self-contained, seekable HyperFrames composition from the actual site.
import fs from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { createRequire, stripTypeScriptTypes } from "node:module";
import assert from "node:assert/strict";

const source = dirname(fileURLToPath(import.meta.url));
const root = resolve(source, "../../..");
const require = createRequire(import.meta.url);
const { filmLessons } = require(join(root, "lib/film-lessons.ts"));
const { films } = require(join(root, "lib/films.ts"));
const out = join(root, "output/cinema");
const phone = process.argv.includes("--portrait");
const slug = filmLessons.find(({slug})=>process.argv.includes("--"+slug))?.slug ?? "queen";
const lesson = filmLessons.find(v => v.slug === slug);
const dest = join(out, (slug === "queen" ? "master" : slug) + (phone ? "-portrait" : ""));
const width = phone ? 960 : 1920, height = phone ? 1200 : 1080;
const dir = path => fs.mkdirSync(path, { recursive: true });
const write = (name, value) => {
  dir(dirname(join(dest,name)));
  fs.writeFileSync(join(dest,name), value);
};
const copy = (file, name) => {
  dir(dirname(join(dest,name)));
  fs.copyFileSync(file, join(dest,name));
};
const san = [...lesson.leadIn, ...lesson.san];
const game = new Chess(lesson.start);
const state = () => game.board().flat().filter(Boolean);
const positions = [state()];
const moves = san.map(v => {
  if (slug === "queen" && v === "Ke7") assert.deepEqual(game.moves(),["Ke7"]);
  if (slug === "passing" && v === "exd6#") {
    assert.deepEqual(game.moves().filter(s => s.endsWith("#")), [v]);
    assert.equal(game.fen().split(" ")[3], "d6");
  }
  const number = game.moveNumber();
  const move = game.move(v,{strict:true});
  assert.equal(move.san,v);
  positions.push(state());
  return {from:move.from,to:move.to,type:move.piece,color:move.color,
    taken:move.isEnPassant() ? move.to[0]+move.from[1] : move.captured ? move.to : undefined,
    promotion:move.promotion,san:move.san,number};
});
assert(game.isCheckmate());
const choices = {};
if (slug === "duet") {
  const trial = new Chess(lesson.start);
  assert.deepEqual(trial.moves().filter(s => s.endsWith("#")), ["Nb3#"]);
  assert.deepEqual(game.attackers("a1","b").sort(),["b3","h1"]);
  assert.equal(game.get("a2").type,"p");
  assert.equal(game.get("b2").type,"p");
  const [check,block] = lesson.alternative.san;
  for (const [key,san] of [["check",check],["block",block],["mate","Rxf1#"]]) {
    if (key === "block") assert.deepEqual(trial.moves(),[block]);
    const move=trial.move(san,{strict:true});
    choices[key]={san,men:trial.board().flat().filter(Boolean),from:move.from,to:move.to,
      taken:move.captured ? move.to : undefined};
  }
  assert(trial.isCheckmate());
}
if (slug === "castle") {
  const trial = new Chess(lesson.start);
  assert.deepEqual(trial.moves().filter(s => s.endsWith("#")), ["O-O#"]);
  assert.equal(game.get("f1").type, "r");
  assert.equal(game.get("g1").type, "k");
  const [check,reply] = lesson.alternative.san;
  for (const [key, san] of [["check",check],["escape",reply]]) {
    if (key === "escape") assert.deepEqual(trial.moves(),[reply]);
    const move=trial.move(san,{strict:true});
    choices[key]={san,men:trial.board().flat().filter(Boolean),from:move.from,to:move.to};
  }
}
if (slug==="fourth") {
  for (const type of ["q","r","b","n"]) {
    const trial = new Chess(lesson.start);
    const move = trial.move({from:"f7",to:"f8",promotion:type});
    assert(type==="n" ? trial.isCheckmate() : trial.isStalemate());
    choices[type] = {san:move.san,men:trial.board().flat().filter(Boolean)};
  }
}
const schedule = JSON.parse(fs.readFileSync(join(source,"beats.json"),"utf-8"))[slug];
assert.equal(schedule.contacts.length,slug==="fourth"?4:moves.length);
const {duration} = schedule;
assert.equal(duration,films[slug].seconds);
const info = {slug,width,height,duration,positions,moves,choices,schedule,phone,title:lesson.title[0]};
write("score.js","export default "+JSON.stringify(info)+";\n");
for (const name of ["studio-set","sculpture"]) {
  const code = fs.readFileSync(join(root,"lib",name+".ts"),"utf8")
    .replace('import { withBasePath } from "./config";','const withBasePath = path => "."+path;');
  write(name+".js",stripTypeScriptTypes(code));
}
for (const name of ["king","queen","rook","bishop","knight","pawn"]) {
  copy(join(root,"public/studio",name+".glb"),"studio/"+name+".glb");
}
copy(join(root,"public/studio/grain.png"),"studio/grain.png");
for (const path of [
  "build/three.module.js","build/three.core.js","examples/jsm/geometries/RoundedBoxGeometry.js",
  "examples/jsm/loaders/GLTFLoader.js","examples/jsm/libs/meshopt_decoder.module.js",
  "examples/jsm/utils/BufferGeometryUtils.js","examples/jsm/utils/SkeletonUtils.js"
]) copy(join(root,"node_modules/three",path),"three/"+path);
for (const [name,path] of Object.entries({
  tight:"@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2",
  serif:"@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
  geist:"@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  mono:"@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2"
})) copy(join(root,"node_modules",path),name+".woff2");
copy(join(root,"output/tools/cinema/node_modules/gsap/dist/gsap.min.js"),"gsap.min.js");
for (const file of ["stage.js","graphics.js"]) copy(join(source,file),file);
copy(join(source,["passing","castle","duet"].includes(slug)?slug+".js":"edit.js"),"edit.js");
if (slug==="passing") for (const name of ["dust.js","lens.js"]) copy(join(source,name),name);
if (slug==="castle") for (const name of ["engrave.js","lens.js"]) copy(join(source,name),name);
if (slug==="duet") for (const name of ["instrument.js","lens.js"]) copy(join(source,name),name);
if (slug==="queen") for (const file of fs.readdirSync(join(out,"captures")).filter(v=>v.endsWith(".png")))
  copy(join(out,"captures",file),"captures/"+file);
const audio = join(out,slug+".wav");
if (fs.existsSync(audio)) copy(audio,"foley.wav");
const page = fs.readFileSync(join(source,"composition.html"),"utf8")
  .replaceAll("$WIDTH",String(width)).replaceAll("$HEIGHT",String(height))
  .replaceAll("$DURATION",String(duration))
  .replaceAll("$TITLE",lesson.title[0])
  .replace("$AUDIO",fs.existsSync(audio)?
    '<audio id="sound" class="clip" src="foley.wav" data-start="0" data-duration="'+duration+'" data-track-index="1" data-volume="1"></audio>':"");
write("index.html",page);
console.log(dest, width+"x"+height, duration+"s", moves.map(v=>v.san).join(" "));
