import { ENGINE_URL } from "./config";
import { Chess, parseMove } from "./chess";

export type Variation = {
  depth:number;
  /** White's point of view, in hundredths of a pawn. */
  cp:number;
  mate?:number;
  moves:string[];
};
type Request = {
  fen:string;
  depth:number;
  time:number;
  skill?:number;
  lines?:number;
  searchMoves?:string[];
  progress?:(lines:Variation[])=>void;
  signal?:AbortSignal;
};
export type Analysis = {best:string;lines:Variation[]};

export function readVariation(message:string,white:boolean) {
  if (/\b(?:lowerbound|upperbound)\b/.test(message)) return;
  const match=/\bdepth (\d+).*?\bscore (cp|mate) (-?\d+).*?\bpv (.+)$/.exec(message);
  if(!match)return;
  const index=Number(/\bmultipv (\d+)/.exec(message)?.[1]||1)-1;
  const value=Number(match[3])*(white?1:-1);
  const mate=match[2]==="mate"?value:undefined;
  const cp=mate==null?value:mate===0?(white?-100000:100000):Math.sign(mate)*(100000-Math.abs(mate));
  const line={depth:Number(match[1]),cp,mate,moves:match[4].trim().split(/\s+/)};
  return {index,line};
}

export const scoreText=(v:Variation)=>v.mate!=null?(v.mate<0?"−":"")+"M"+Math.abs(v.mate):
  (v.cp>0?"+":v.cp<0?"−":"")+(Math.abs(v.cp)/100).toFixed(2);

export function endVariation(game:Chess):Variation|null {
  if(game.isCheckmate())return {cp:game.turn()==="w"?-100000:100000,moves:[],depth:0};
  if(game.isDraw())return {cp:0,moves:[],depth:0};
  return null;
}

/** A single UCI client per workspace. Finish a stopped search before dispatching
 * the next position. Otherwise a delayed bestmove can land on a new board. */
export class Engine {
  private worker:Worker|null=null;
  private queue=Promise.resolve();
  private rejectCurrent:((reason:Error)=>void)|null=null;
  private closed=false;
  dispose(){
    this.closed=true;
    this.rejectCurrent?.(new DOMException("Closed","AbortError"));
    this.worker?.terminate();
    this.worker=null;
  }
  search(options:Request):Promise<Analysis>{
    const task=this.queue.then(()=>this.run(options));
    this.queue=task.then(()=>{},()=>{});
    return task;
  }
  private async run({fen,depth,time,lines=1,skill=20,searchMoves,progress,signal}:Request):Promise<Analysis> {
    if(signal?.aborted||this.closed)throw new DOMException("Stopped","AbortError");
    const legal=new Chess(fen).moves({verbose:true}).map(move=>move.lan);
    if(!legal.length)throw new Error("No legal engine move");
    if(searchMoves&&(!searchMoves.length||searchMoves.some(move=>!legal.includes(move))))throw new Error("Invalid root move");
    lines=Math.max(1,Math.min(lines,searchMoves?.length??legal.length));
    const white=fen.split(" ")[1]==="w";
    const init=!this.worker;
    const worker=this.worker??=new Worker(ENGINE_URL);
    return new Promise<Analysis>((resolve,reject)=>{
      let rows:Variation[]=[];
      const depths=new Map<number,Variation[]>();
      const send=(input:string)=>worker.postMessage(input);
      let searching=false;
      const timeout=window.setTimeout(()=>fail(new Error("Engine timed out")),15000+time);
      function stop(){if(searching)send("stop");}
      signal?.addEventListener("abort",stop,{once:true});
      const finish=()=>{
        clearTimeout(timeout);
        signal?.removeEventListener("abort",stop);
        worker.onmessage=null;
        worker.onerror=null;
        this.rejectCurrent=null;
      };
      const fail=(reason:Error)=>{
        finish();
        worker.terminate();
        this.worker=null;
        reject(reason);
      };
      this.rejectCurrent=fail;
      worker.onerror=()=>fail(new Error("Engine could not start"));
      function prepare(){
        send("setoption name Skill Level value "+skill);
        send("setoption name MultiPV value "+lines);
        send("isready");
      }
      worker.onmessage=({data})=>{
        const msg=String(data).trim();
        if(msg==="uciok")prepare();
        else if(msg==="readyok"&&!searching){
          if(signal?.aborted){finish();reject(new DOMException("Stopped","AbortError"));return;}
          send("position fen "+fen);
          searching=true;
          send("go depth "+depth+" movetime "+time+(searchMoves?" searchmoves "+searchMoves.join(" "):""));
        } else if(msg.startsWith("info ")&&!signal?.aborted){
          const data=readVariation(msg,white);
          if(!data||data.index<0||data.index>=lines)return;
          const sameDepth=depths.get(data.line.depth)||[];
          sameDepth[data.index]=data.line;depths.set(data.line.depth,sameDepth);
          if(Array.from({length:lines},(_,i)=>sameDepth[i]).every(Boolean)&&(!rows.length||data.line.depth>=rows[0].depth)){
            rows=[...sameDepth];progress?.(rows);
          }
        } else if(msg.startsWith("bestmove ")){
          finish();
          if(signal?.aborted){reject(new DOMException("Stopped","AbortError"));return;}
          const best=msg.split(/\s+/)[1];
          try {
            new Chess(fen).move(parseMove(best));
            if(searchMoves&&!searchMoves.includes(best))throw Error("Engine ignored root restriction");
            if(!rows.length)throw Error("Missing exact engine score");
            resolve({best,lines:rows});
          }catch{reject(new Error("No legal engine move"));}
        }
      };
      if(init)send("uci");else prepare();
    });
  }
}

export const levels:ReadonlyArray<{name:[string,string];skill:number;depth:number;time:number}>=[
  {name:["Beginner","শিক্ষানবিশ"],skill:0,depth:3,time:240},
  {name:["Casual","সাধারণ"],skill:3,depth:6,time:400},
  {name:["Club","মাঝারি"],skill:8,depth:10,time:700},
  {name:["Expert","দক্ষ"],skill:15,depth:14,time:1300},
  {name:["Master","মাস্টার"],skill:20,depth:21,time:2300}
] as const;
