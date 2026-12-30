import { Chess, DEFAULT_POSITION, opposite, parseMove, replay, verdict, type Color, type Result } from "./chess";

export type Timing={minutes:number;bonus:number};
export const clocks:Timing[]=[
  {minutes:0,bonus:0},{minutes:1,bonus:0},{minutes:3,bonus:2},
  {minutes:5,bonus:0},{minutes:10,bonus:0},{minutes:15,bonus:10}
];
export type Clock={w:number;b:number;at:number};
export type Side=Color|"random";
export type Setup={bot:boolean;level:number;side:Side;timing:Timing};
export type RecordGame={
  id:string;start:string;moves:string[];white:string;black:string;
  ended:Result|null;date:number;kind:"bot"|"local"|"online"|"study";side?:Color;
};
export type Match=RecordGame&{
  setup:Setup;
  side:Color;
  clock:Clock;
  previous:Clock[];
};

export const turnAt=(moves:readonly string[]):Color=>moves.length%2===0?"w":"b";
export const clockAt=(clock:Clock,side:Color,at:number,active:boolean):Clock=>({
  ...clock,[side]:Math.max(0,clock[side]-(active?Math.max(0,at-clock.at):0))
});

export function makeMatch(setup:Setup,at:number):Match{
  const side:Color=setup.side==="random"?(Math.random()<.5?"w":"b"):setup.side;
  const time=setup.timing.minutes*60000;
  const names=setup.bot?["You","Stockfish · "+(setup.level+1)]:["White","Black"];
  if(setup.bot&&side==="b")names.reverse();
  return {id:"game-"+at,kind:setup.bot?"bot":"local",setup,start:DEFAULT_POSITION,moves:[],
    white:names[0],black:names[1],date:at,ended:null,side,clock:{w:time,b:time,at},previous:[]};
}

export function onFlag(game:Chess):Result {
  const winner=opposite(game.turn());
  const pieces=game.board().flat().filter(piece=>piece?.color===winner&&piece.type!=="k");
  const bareKing=game.board().flat().every(piece=>!piece||piece.color===winner||piece.type==="k");
  const loneMinor=pieces.length===1&&(pieces[0]!.type==="b"||pieces[0]!.type==="n");
  return {winner:!pieces.length||game.isInsufficientMaterial()||(bareKing&&loneMinor)?null:winner,reason:"time"};
}

export function flag(match:Match,at:number):Match{
  if(match.ended||!match.setup.timing.minutes)return match;
  const side=turnAt(match.moves);
  const clock=clockAt(match.clock,side,at,true);
  if(clock[side]>0)return match;
  return {...match,clock,ended:onFlag(replay(match.start,match.moves))};
}

export function playMove(match:Match,uci:string,at:number):Match {
  if(match.ended)return match;
  const current=flag(match,at);
  if(current.ended)return current;
  const game=replay(match.start,match.moves);
  const side=game.turn();
  const clock=clockAt(match.clock,side,at,!!match.setup.timing.minutes);
  try {game.move(parseMove(uci));}catch{return match;}
  clock.at=at;
  clock[side]+=match.setup.timing.bonus*1000;
  return {...match,clock,moves:[...match.moves,uci],ended:verdict(game),previous:[...match.previous,match.clock]};
}

export function finishMatch(match:Match,ended:Result,at:number):Match{
  const current=flag(match,at);
  if(current.ended)return current;
  const clock=clockAt(match.clock,turnAt(match.moves),at,!!match.setup.timing.minutes);
  return {...match,clock:{...clock,at},ended};
}

export function takeBack(match:Match,at:number):Match{
  const current=flag(match,at);
  if(current.ended||!match.moves.length)return current;
  const n=match.moves.length-(match.setup.bot&&turnAt(match.moves)===match.side?2:1);
  if(n<0)return match;
  return {...match,moves:match.moves.slice(0,n),previous:match.previous.slice(0,n),clock:{...match.previous[n],at}};
}

export function asGame(match:RecordGame):RecordGame{
  const {id,start,moves,white,black,ended,date,kind,side}=match;
  return {id,start,moves,white,black,ended,date,kind,side};
}

export function localResult(game:RecordGame){
  const check=replay(game.start,game.moves);
  return {...game,start:new Chess(game.start).fen(),ended:verdict(check)??game.ended};
}
