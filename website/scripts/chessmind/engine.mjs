import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { studyPosition,terminalPosition } from "./position.mjs";

const choices=["../../public/engine/stockfish-19-lite-single.js","../../node_modules/stockfish/bin/stockfish-19-lite-single.js"];
export const engineFile=()=>choices.map(relative=>fileURLToPath(new URL(relative,import.meta.url))).find(file=>fs.existsSync(file)&&fs.existsSync(file.replace(/\.js$/,".wasm")));
export const engineInfo=()=>({name:"Stockfish 19",available:!!engineFile()});

export function legalPv(fen,moves) {
  const board=new Chess(fen),pv=[];
  try{for(const uci of moves){
    if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return null;
    const move=board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
    pv.push({uci,san:move.san});
  }}catch{return null;}
  return pv;
}

/** Bounded, isolated UCI invocation. No input is executed through a shell. */
export function analyzePosition(fen,{time=750,depth=16,count=3,signal}={}) {
  const board=studyPosition(fen),terminal=terminalPosition(board);
  if(terminal)return Promise.resolve({name:"Stockfish 19",depth:0,lines:[]});
  const file=engineFile();
  if(!file)return Promise.reject(Error("Stockfish is unavailable. Run npm run prepare:engine."));
  count=Math.min(3,Math.max(1,count),board.moves().length);
  return new Promise((resolve,reject)=>{
    if(signal?.aborted)return reject(Error("Analysis cancelled."));
    const child=spawn(process.execPath,[file],{stdio:["pipe","pipe","pipe"],windowsHide:true});
    const linesByDepth=new Map();
    let settled=false,started=false,stderr="";
    const reader=createInterface({input:child.stdout});
    const timer=setTimeout(()=>finish(Error("The analysis engine timed out.")),10000);
    const abort=()=>finish(Error("Analysis cancelled."));
    const write=text=>{if(!child.stdin.destroyed)child.stdin.write(text+"\n");};
    function finish(error,result){
      if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);
      reader.close();child.stdin.destroy();child.kill();
      if(error)reject(error);else resolve(result);
    }
    signal?.addEventListener("abort",abort,{once:true});
    child.on("error",()=>finish(Error("The analysis engine could not start.")));
    child.stdin.on("error",()=>{});
    child.stderr.on("data",chunk=>{stderr=(stderr+chunk).slice(-2048);});
    child.on("exit",()=>{if(!settled)finish(Error("The analysis engine stopped unexpectedly."));});
    reader.on("line",message=>{
      if(settled)return;
      if(message==="uciok"){
        write("setoption name Threads value 1");write("setoption name Hash value 32");
        write("setoption name MultiPV value "+count);write("isready");
      }else if(message==="readyok"&&!started){
        started=true;write("position fen "+board.fen());write("go depth "+Math.min(20,Math.max(1,depth))+" movetime "+Math.min(1500,Math.max(50,time)));
      }else if(message.startsWith("info ")&&!/\b(?:upperbound|lowerbound)\b/.test(message)){
        const match=/\bdepth (\d+).*?\bscore (cp|mate) (-?\d+).*?\bpv (.+)$/.exec(message);
        if(!match)return;
        const index=Number(/\bmultipv (\d+)/.exec(message)?.[1]||1)-1;
        const pv=legalPv(board.fen(),match[4].trim().split(/\s+/));
        if(index<0||index>=count||!pv?.length)return;
        const sign=board.turn()==="w"?1:-1,score=Number(match[3])*sign;
        const mate=match[2]==="mate"?score:undefined;
        const cp=mate===undefined?score:score===0?-sign*100000:Math.sign(score)*(100000-Math.abs(score));
        const depth=Number(match[1]),group=linesByDepth.get(depth)||[];
        group[index]={uci:pv[0].uci,san:pv[0].san,cp,...(mate===undefined?{}:{mate}),pv};
        linesByDepth.set(depth,group);
      }else if(message.startsWith("bestmove ")){
        const complete=[...linesByDepth.entries()].filter(([,rows])=>Array.from({length:count},(_,i)=>!!rows[i]).every(Boolean)).sort((a,b)=>b[0]-a[0])[0];
        if(!complete)return finish(Error("The engine did not return a complete legal variation."));
        finish(null,{name:"Stockfish 19",depth:complete[0],lines:complete[1]});
      }
    });
    write("uci");
  });
}
