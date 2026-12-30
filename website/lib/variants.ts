import { defaultPosition, setupPosition, normalizeMove, type Position } from "chessops/variant";
import { makeBoardFen, makeFen, parseFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import { charToRole, makeSquare, makeUci, parseSquare, parseUci, roleToChar } from "chessops/util";
import { isNormal, ROLES, type Move, type Rules, type Role } from "chessops/types";
import type { PieceSymbol, Square } from "./chess";

export const variantIds=["chess","chess960","crazyhouse","kingofthehill","3check","antichess","atomic","horde","racingkings"] as const;
export type Variant=typeof variantIds[number];
export const variants:{id:Variant;name:[string,string];rule:[string,string];mark:string}[]=[
  {id:"chess",name:["Standard","স্ট্যান্ডার্ড"],rule:["Checkmate the opposing king. In this variant studio, castle by moving your king onto its rook.","প্রতিপক্ষের রাজাকে কিস্তিমাত করুন। এই স্টুডিওতে ক্যাসল করতে রাজাকে নিজের নৌকার ঘরে নিন।"],mark:"01"},
  {id:"chess960",name:["Chess960","চেস ৯৬০"],rule:["960 starting positions. To castle, move your king onto its rook.","৯৬০ রকম শুরুর অবস্থান। ক্যাসল করতে রাজাকে নিজের নৌকার ঘরে নিন।"],mark:"960"},
  {id:"crazyhouse",name:["Crazyhouse","ক্রেজিহাউস"],rule:["Captured pieces join your reserve. Drop one onto a legal empty square instead of moving.","ধরা ঘুঁটি আপনার রিজার্ভে যায়। চালের বদলে বৈধ খালি ঘরে বসাতে পারেন।"],mark:"+"},
  {id:"kingofthehill",name:["King of the Hill","কিং অব দ্য হিল"],rule:["Reach d4, e4, d5 or e5 with your king to win. Checkmate also wins.","রাজাকে d4, e4, d5 বা e5 ঘরে নিলেই জয়। কিস্তিমাতেও জিতবেন।"],mark:"△"},
  {id:"3check",name:["Three-check","থ্রি চেক"],rule:["Give three checks to win. Standard checkmate still counts.","তিনবার চেক দিয়ে জিতুন। সাধারণ কিস্তিমাতেও জয়।"],mark:"3+"},
  {id:"antichess",name:["Antichess","অ্যান্টিচেস"],rule:["Captures are compulsory. Lose every piece or have no legal move to win. Kings are ordinary pieces.","ধরার সুযোগ থাকলে ধরতেই হবে। সব ঘুঁটি হারালে বা বৈধ চাল না থাকলে জয়। রাজাও সাধারণ ঘুঁটি।"],mark:"−"},
  {id:"atomic",name:["Atomic","অ্যাটমিক"],rule:["Captures explode the capturing piece and adjacent non-pawns. Explode the enemy king to win.","ধরার সময় ঘুঁটি ও পাশের বোড়ে ছাড়া অন্য ঘুঁটি বিস্ফোরিত হয়। শত্রুর রাজা উড়িয়ে জিতুন।"],mark:"✳"},
  {id:"horde",name:["Horde","হোর্ড"],rule:["White’s pawn horde faces Black’s army. White wins by mate; Black by capturing every white pawn and promoted piece.","সাদার বোড়ের বাহিনী বনাম কালোর সৈন্য। সাদা মাত দিয়ে, কালো সব সাদা ঘুঁটি ধরে জিতবে।"],mark:"36"},
  {id:"racingkings",name:["Racing Kings","রেসিং কিংস"],rule:["Race your king to rank eight. Giving check is illegal. Black gets a final reply if White arrives first.","রাজাকে আট নম্বর সারিতে নিন। চেক দেওয়া নিষেধ। সাদা আগে পৌঁছালে কালো শেষ চালের সুযোগ পায়।"],mark:"↑"}
];
export function chess960Fen(index:number){
  if(!Number.isInteger(index)||index<0||index>959)throw Error("Choose a position from 0 to 959");
  let n=index;
  const rank=Array<string>(8).fill("");
  rank[n%4*2+1]="b";n=Math.floor(n/4);
  rank[n%4*2]="b";n=Math.floor(n/4);
  let free=rank.map((v,i)=>v?-1:i).filter(i=>i>=0);
  rank[free[n%6]]="q";n=Math.floor(n/6);
  free=rank.map((v,i)=>v?-1:i).filter(i=>i>=0);
  const pairs=[[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]];
  for(const k of pairs[n])rank[free[k]]="n";
  free=rank.map((v,i)=>v?-1:i).filter(i=>i>=0);
  rank[free[0]]="r";rank[free[1]]="k";rank[free[2]]="r";
  const back=rank.join(""),rights=free.filter((_,i)=>i!==1).reverse().map(f=>"abcdefgh"[f]).join("");
  return `${back}/pppppppp/8/8/8/8/PPPPPPPP/${back.toUpperCase()} w ${rights.toUpperCase()+rights} - 0 1`;
}
export function initialVariant(id:Variant,index=518):Position{
  return id==="chess960"?readVariant(id,chess960Fen(index)):defaultPosition(id);
}
export function readVariant(id:Variant,fen:string):Position{
  if(fen.length>500)throw Error("Position too long");
  return setupPosition(id==="chess960"?"chess":id,parseFen(fen).unwrap()).unwrap();
}
export function variantFen(pos:Position){return makeFen(pos.toSetup());}
/** A drawing-only FEN. Full variant FEN (pockets/check counters) stays in the rules position. */
export function drawingFen(pos:Position){return makeBoardFen(pos.board).replaceAll("~","")+" "+(pos.turn==="white"?"w":"b")+" - - 0 1";}
export function variantMoves(pos:Position,from:Square){
  const square=parseSquare(from),piece=pos.board.get(square);
  if(!piece||piece.color!==pos.turn||pos.isEnd())return [];
  const moves:{from:Square;to:Square;promotion?:PieceSymbol}[]=[];
  for(const to of pos.dests(square)){
    const promotion=piece.role==="pawn"&&(to<8||to>=56);
    if(promotion){
      for(const role of (pos.rules==="antichess"?["queen","rook","bishop","knight","king"]:["queen","rook","bishop","knight"]) as Role[])
        if(pos.isLegal({from:square,to,promotion:role}))moves.push({from,to:makeSquare(to),promotion:roleToChar(role)});
    }else moves.push({from,to:makeSquare(to)});
  }
  return moves;
}
export function allVariantMoves(pos:Position):Move[]{
  if(pos.isEnd())return [];
  const moves:Move[]=[];
  for(const from of pos.board[pos.turn])for(const move of variantMoves(pos,makeSquare(from))){
    moves.push({from,to:parseSquare(move.to),...(move.promotion?{promotion:charToRole(move.promotion)}:{})});
  }
  if(pos.pockets)for(const role of ROLES)if(pos.pockets[pos.turn][role]>0)for(const to of pos.dropDests()){
    const drop={role,to};if(pos.isLegal(drop))moves.push(drop);
  }
  return moves;
}
export function playVariant(pos:Position,uci:string){
  const move=parseUci(uci);
  if(!move||pos.isEnd()||!pos.isLegal(move))throw Error("Illegal variant move");
  const san=makeSan(pos,move),next=pos.clone();
  next.play(normalizeMove(pos,move));
  return {pos:next,san,uci:makeUci(move)};
}
export type VariantGame={v:1;id:Variant;start:string;moves:string[];date:number;resigned?:"white"|"black";agreed?:boolean};
export function replayVariant(record:VariantGame,count=record.moves.length){
  let pos=readVariant(record.id,record.start);
  const sans:string[]=[],keys=[repetitionKey(pos)];
  for(const uci of record.moves.slice(0,count)){
    if(variantOutcome(pos,keys))throw Error("Moves after game ended");
    const played=playVariant(pos,uci);pos=played.pos;sans.push(played.san);keys.push(repetitionKey(pos));
  }
  return {pos,sans,keys};
}
export function repetitionKey(pos:Position){
  // En passant only matters when a legal capture exists; chessops normalizes setup EP.
  const parts=variantFen(pos).split(" ");return parts.slice(0,pos.remainingChecks?5:4).join(" ");
}
export function variantOutcome(pos:Position,keys:string[]=[]):{winner:"white"|"black"|undefined;reason:string}|undefined{
  const outcome=pos.outcome();
  if(outcome)return {...outcome,reason:pos.isVariantEnd()?"goal":pos.isCheckmate()?"mate":pos.isStalemate()?"stalemate":"material"};
  if(keys.filter(key=>key===repetitionKey(pos)).length>=3)return {winner:undefined,reason:"repetition"};
  if(pos.halfmoves>=100&&pos.rules!=="crazyhouse")return {winner:undefined,reason:"fifty"};
}
export function validateVariantGame(value:unknown):VariantGame{
  const record=value as VariantGame;
  if(!record||record.v!==1||!variantIds.includes(record.id)||typeof record.start!=="string"||!Array.isArray(record.moves)||record.moves.length>1500||!record.moves.every(m=>typeof m==="string"&&m.length<8)||!Number.isFinite(record.date)||
    (record.resigned!==undefined&&record.resigned!=="white"&&record.resigned!=="black")||(record.agreed!==undefined&&typeof record.agreed!=="boolean"))throw Error("Invalid variant game");
  replayVariant(record);
  return {v:1,id:record.id,start:record.start,moves:[...record.moves],date:record.date,...(record.resigned?{resigned:record.resigned}:{}),...(record.agreed?{agreed:true}:{})};
}
export function variantPgn(record:VariantGame){
  const {pos,sans,keys}=replayVariant(record),out=record.resigned?{winner:record.resigned==="white"?"black":"white"}:record.agreed?{winner:undefined}:variantOutcome(pos,keys);
  const score=out?out.winner==="white"?"1-0":out.winner==="black"?"0-1":"1/2-1/2":"*";
  const title=variants.find(v=>v.id===record.id)!.name[0];
  const start=readVariant(record.id,record.start),offset=start.turn==="white"?0:1;
  const moves=sans.map((san,i)=>{
    const ply=i+offset,number=start.fullmoves+Math.floor(ply/2);
    return (ply%2===0?number+". ":i===0?number+"... ":"")+san;
  }).join(" ");
  return `[Event "Rookaxis Variants"]\n[Variant "${title}"]\n[SetUp "1"]\n[FEN "${record.start}"]\n[Result "${score}"]\n\n${moves} ${score}`;
}
export { isNormal, makeUci, makeSquare, parseSquare, charToRole, roleToChar };
export type { Position, Role, Rules };
