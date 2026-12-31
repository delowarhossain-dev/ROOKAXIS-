import { DEFAULT_POSITION, type Result } from "./chess";
import { asGame, clocks, localResult, type RecordGame, type Match, type Clock } from "./match";
import type { ReviewUpdate } from "./review";
import { captureReview, restoreReview, validReview, type LibraryGame } from "./saved-review";
import { openings, puzzles } from "./study";
import { readStore, writeStore } from "./device-store";
import { validRecall, type Recall } from "./recall";
export { readStore, writeStore } from "./device-store";

const endings=new Set(["mate","stalemate","repetition","material","fifty","resign","time","agreed","abandoned","record"]);
function validResult(value:unknown):value is Result|null{
  if(value===null)return true;
  if(!value||typeof value!=="object")return false;
  const r=value as Result;
  return endings.has(r.reason)&&(r.winner===null||r.winner==="w"||r.winner==="b");
}
function validRecord(value:unknown):value is RecordGame{
  if(!value||typeof value!=="object")return false;
  const r=value as RecordGame;
  return typeof r.id==="string"&&r.id.length>0&&r.id.length<200&&
    typeof r.start==="string"&&r.start.length<200&&Array.isArray(r.moves)&&r.moves.length<=1500&&
    r.moves.every(m=>typeof m==="string"&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))&&
    typeof r.white==="string"&&r.white.length<=200&&typeof r.black==="string"&&r.black.length<=200&&
    Number.isFinite(r.date)&&Math.abs(r.date)<=8.64e15&&["bot","local","online","study"].includes(r.kind)&&
    (r.side===undefined||r.side==="w"||r.side==="b")&&validResult(r.ended);
}
function validClock(clock:Clock){
  return clock&&["w","b","at"].every(key=>Number.isFinite(clock[key as keyof Clock])&&clock[key as keyof Clock]>=0);
}
export function savedMatch():Match|null{
  const match=readStore<Match|null>("match",null);
  if(!validRecord(match)||!match)return null;
  try{
    if(match.start!==DEFAULT_POSITION||match.moves.length>1024||
      !Array.isArray(match.previous)||match.previous.length!==match.moves.length||
      !match.previous.every(validClock)||!validClock(match.clock)||
      !match.setup||typeof match.setup.bot!=="boolean"||
      !Number.isInteger(match.setup.level)||match.setup.level<0||match.setup.level>4||
      !["w","b","random"].includes(match.setup.side)||!["w","b"].includes(match.side)||
      !clocks.some(c=>c.minutes===match.setup.timing?.minutes&&c.bonus===match.setup.timing?.bonus))return null;
    return {...match,...localResult(match)};
  }catch{return null;}
}
export const REPORT_LIMIT = 24;
const reportBudget = 480_000;
const sameGame = (a: RecordGame, b: RecordGame) => a.id === b.id && a.start === b.start &&
  a.moves.length === b.moves.length && a.moves.every((m, i) => m === b.moves[i]);

export function readLibrary(): LibraryGame[] {
  const items = readStore<unknown>("games", []);
  if (!Array.isArray(items)) return [];
  const games: LibraryGame[] = [];
  const ids = new Set<string>();
  for (const item of items) {
    if (!validRecord(item) || ids.has(item.id)) continue;
    const game: LibraryGame = asGame(item);
    const report = (item as LibraryGame).report;
    if (validReview(game, report)) game.report = report;
    const recall = (item as LibraryGame).finishRecall;
    if (game.ended?.reason === "mate" && validRecall(recall)) game.finishRecall = recall;
    games.push(game);
    ids.add(game.id);
    if (games.length === 100) break;
  }
  return games;
}

export function readArchive(): RecordGame[] {
  return readLibrary().map(asGame);
}

export function openSavedGame(item: RecordGame) {
  const game = readLibrary().find(g => sameGame(item, g));
  return { saved: !!game, result: game?.report && restoreReview(item, game.report) };
}

// Keep game and report together so deletion and replacement are atomic.
// If space runs low, optional reports yield to new games. A failed review
// refresh leaves the previous archive (including its completed report) intact.
function writeLibrary(games: LibraryGame[], refresh?: LibraryGame) {
  const newest = games.filter(g => g.report).sort((a, b) =>
    a === refresh ? -1 : b === refresh ? 1 : b.report!.saved - a.report!.saved);
  let used = 0;
  const kept: LibraryGame[] = [];
  for (const item of newest) {
    const size = JSON.stringify(item.report).length;
    if (kept.length < REPORT_LIMIT && size + used <= reportBudget) {
      kept.push(item);
      used += size;
    } else delete item.report;
  }
  if (refresh && !refresh.report) return false;
  while (!writeStore("games", games)) {
    if (refresh || !kept.length) return false;
    delete kept.pop()!.report;
  }
  return true;
}

export function saveGame(item: RecordGame) {
  if (!validRecord(item)) return false;
  const games = readLibrary();
  const existing = games.find(g => sameGame(g, item));
  const next: LibraryGame = asGame(item);
  if (existing?.report) next.report = existing.report;
  if (existing?.finishRecall && next.ended?.reason === "mate" &&
      next.ended.winner === existing.ended?.winner) next.finishRecall = existing.finishRecall;
  return writeLibrary([next, ...games.filter(g => g.id !== item.id)].slice(0, 100));
}

// Progress belongs to the game. A stale practice tab must never recreate a
// deleted game, overwrite a different game or evict a saved engine report.
export function saveFinishRecall(records: RecordGame[], recall: Recall) {
  if (!validRecall(recall)) return false;
  const games = readLibrary();
  let matched = false;
  for (const game of games) {
    if (game.ended?.reason !== "mate" || !records.some(r => sameGame(game, r) &&
        r.ended?.reason === "mate" && r.ended.winner === game.ended?.winner)) continue;
    game.finishRecall = recall;
    matched = true;
  }
  return matched && writeStore("games", games);
}

export function saveReview(item: RecordGame, result: ReviewUpdate): "saved" | "unsaved" | "failed" {
  const games = readLibrary();
  const match = games.find(g => sameGame(g, item));
  if (!match) return "unsaved";
  const report = captureReview(item, result);
  if (!report) return "failed";
  match.report = report;
  return writeLibrary(games, match) ? "saved" : "failed";
}

export function removeGame(id: string) {
  if (!writeLibrary(readLibrary().filter(g => g.id !== id))) return false;
  // Do not resurrect a deleted result on the next visit to Play.
  const last = readStore<Match | null>("match", null);
  if (last?.id === id && last.ended) writeStore("match", null);
  return true;
}

export type Progress={puzzles:number[];perfect:number[];openings:string[];days:number[]};
export function progress():Progress{
  const p=readStore<Partial<Progress>|null>("progress",{});
  const numbers=(value:unknown,limit:number)=>Array.isArray(value)?[...new Set(value.filter((n):n is number=>Number.isInteger(n)&&n>=0&&n<limit))]:[];
  const solved=numbers(p?.puzzles,puzzles.length);
  const openingKeys=Array.isArray(p?.openings)?[...new Set(p.openings.filter(k=>typeof k==="string"&&/^\d+[wb]$/.test(k)&&Number(k.slice(0,-1))<openings.length))]:[];
  return {puzzles:solved,perfect:numbers(p?.perfect,puzzles.length).filter(n=>solved.includes(n)),
    openings:openingKeys,days:numbers(p?.days,10000000).sort((a,b)=>b-a).slice(0,366)};
}
export function localDay(date=new Date()){
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
}
export function streak(days:number[]){
  const practiced=new Set(days);
  let day=localDay();
  if(!practiced.has(day))day--;
  let count=0;
  while(practiced.has(day--))count++;
  return count;
}
export function complete(type:"puzzles"|"openings",index:number,black:boolean,guided:boolean){
  const old=progress();
  const limit=type==="puzzles"?puzzles.length:openings.length;
  if(!Number.isInteger(index)||index<0||index>=limit)return old;
  if(type==="openings"){
    const key=index+(black?"b":"w");
    if(!old.openings.includes(key))old.openings.push(key);
  }else{
    if(!old.puzzles.includes(index))old.puzzles.push(index);
    if(!guided&&!old.perfect.includes(index))old.perfect.push(index);
  }
  const today=localDay();
  if(!old.days.includes(today))old.days=[today,...old.days.slice(0,365)];
  writeStore("progress",old);
  return old;
}
