import { DEFAULT_POSITION, type Result } from "./chess";
import { asGame, clocks, localResult, type RecordGame, type Match, type Clock } from "./match";
import { openings, puzzles } from "./study";

const prefix="rookaxis.desk.";
export function readStore<T>(key:string,otherwise:T):T{
  try {
    const json=localStorage.getItem(prefix+key);
    if(json!==null)return JSON.parse(json) as T;
  }catch{}
  return otherwise;
}
export function writeStore(key:string,value:unknown):boolean{
  try{
    if(value===null)localStorage.removeItem(prefix+key);
    else localStorage.setItem(prefix+key,JSON.stringify(value));
    return true;
  }catch{return false;}
}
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
    Number.isFinite(r.date)&&["bot","local","online","study"].includes(r.kind)&&
    (r.side===undefined||r.side==="w"||r.side==="b")&&validResult(r.ended);
}
function validClock(clock:Clock){
  return clock&&["w","b","at"].every(key=>Number.isFinite(clock[key as keyof Clock])&&clock[key as keyof Clock]>=0);
}
export function savedMatch():Match|null{
  const match=readStore<Match|null>("match",null);
  if(!validRecord(match)||!match||match.ended)return null;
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
export function readArchive():RecordGame[]{
  const items=readStore<unknown>("games",[]);
  return Array.isArray(items)?items.filter(validRecord).slice(0,100):[];
}
export function saveGame(item:RecordGame){
  if(!validRecord(item))return false;
  const games=[asGame(item),...readArchive().filter(g=>g.id!==item.id)].slice(0,100);
  return writeStore("games",games);
}
export function removeGame(id:string){
  return writeStore("games",readArchive().filter(g=>g.id!==id));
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
