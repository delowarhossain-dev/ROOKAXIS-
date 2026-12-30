import { Chess, DEFAULT_POSITION, importGame, parseMove, replay } from "./chess";
export type Chapter={id:string;title:string;start:string;moves:string[];comments:Record<string,string>};
export type Notebook={v:1;id:string;title:string;chapters:Chapter[];updated:number};
export function newNotebook(date=Date.now()):Notebook{return {v:1,id:"study-"+date,title:"Untitled study",chapters:[{id:"chapter-"+date,title:"Chapter 1",start:DEFAULT_POSITION,moves:[],comments:{}}],updated:date};}
export function validateNotebook(value:unknown):Notebook{
  const n=value as Notebook;
  if(!n||n.v!==1||typeof n.id!=="string"||!n.id||n.id.length>100||typeof n.title!=="string"||!n.title.trim()||n.title.length>100||!Number.isFinite(n.updated)||!Array.isArray(n.chapters)||n.chapters.length<1||n.chapters.length>24)throw Error("Invalid notebook");
  const ids=new Set<string>();
  const chapters=n.chapters.map(c=>{
    if(!c||typeof c.id!=="string"||!c.id||c.id.length>100||ids.has(c.id)||typeof c.title!=="string"||c.title.length>100||!c.title.trim()||typeof c.start!=="string"||c.start.length>200||!Array.isArray(c.moves)||c.moves.length>500||!c.moves.every(m=>typeof m==="string"&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))||!c.comments||typeof c.comments!=="object"||Array.isArray(c.comments))throw Error("Invalid chapter");
    ids.add(c.id);importGame(c.start);replay(c.start,c.moves);
    const comments:Record<string,string>={};
    for(const [key,text] of Object.entries(c.comments)){
      if(!/^\d+$/.test(key)||Number(key)>c.moves.length||typeof text!=="string"||text.length>2000)throw Error("Invalid comment");
      comments[key]=text;
    }
    return {id:c.id,title:c.title.trim(),start:new Chess(c.start).fen(),moves:[...c.moves],comments};
  });
  return {v:1,id:n.id,title:n.title.trim(),chapters,updated:n.updated};
}
export function chapterFromText(text:string,title:string,id:string):Chapter{
  const parsed=importGame(text);
  if(parsed.moves.length>500)throw Error("Chapter limit is 500 plies");
  return {id,title:title.trim().slice(0,100)||"Imported chapter",start:parsed.start,moves:parsed.moves,comments:{}};
}
export function forkChapter(chapter:Chapter,at:number,id:string):Chapter{
  if(!Number.isInteger(at)||at<0||at>chapter.moves.length)throw Error("Invalid branch point");
  return {...chapter,id,title:(chapter.title+" · variation").slice(0,100),moves:chapter.moves.slice(0,at),comments:Object.fromEntries(Object.entries(chapter.comments).filter(([n])=>Number(n)<=at))};
}
export function notebookPgn(notebook:Notebook){
  return notebook.chapters.map(c=>{
    const game=new Chess(c.start);game.setHeader("Event",notebook.title.replace(/[\r\n"\\]/g,""));game.setHeader("Chapter",c.title.replace(/[\r\n"\\]/g,""));
    if(c.comments[0])game.setComment(c.comments[0]);
    c.moves.forEach((uci,i)=>{game.move(parseMove(uci));if(c.comments[i+1])game.setComment(c.comments[i+1]);});
    return game.pgn({maxWidth:90});
  }).join("\n\n");
}
export function editorFen(board:Record<string,string>,turn:"w"|"b",rights:string,ep:string){
  const ranks:string[]=[];
  for(let rank=8;rank>=1;rank--){let row="",empty=0;for(const file of "abcdefgh"){
    const piece=board[file+rank];if(piece){if(empty){row+=empty;empty=0;}row+=piece;}else empty++;
  }if(empty)row+=empty;ranks.push(row);}
  return ranks.join("/")+" "+turn+" "+(rights||"-")+" "+(ep||"-")+" 0 1";
}
export function validateEditorFen(fen:string){
  const parsed=importGame(fen),game=new Chess(parsed.start);
  for(const side of ["w","b"] as const){const pieces=game.board().flat().filter(p=>p?.color===side);if(pieces.length>16||pieces.filter(p=>p!.type==="p").length>8)throw Error("Too many pieces for standard chess");}
  return parsed.start;
}
