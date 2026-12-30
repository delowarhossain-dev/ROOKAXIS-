import { Chess, DEFAULT_POSITION, type Color, type Move, type PieceSymbol, type Square } from "chess.js";

export { Chess, DEFAULT_POSITION };
export type { Color, Move, PieceSymbol, Square };
export type Promotion = "q"|"r"|"b"|"n";
export type PlayMove = (from:Square, to:Square, promotion?:Promotion) => void;
export type Turn = Pick<Move,"from"|"to">;

// Some boards receive only the last pair of squares and the resulting FEN.
// Only infer a second moving piece for a completed orthodox castle.
export function castledRook(board: Chess, last?: Turn): Turn | undefined {
  if (!last || (last.from !== "e1" && last.from !== "e8")) return;
  const rank = last.from[1];
  const short = last.to === "g" + rank;
  if (!short && last.to !== "c" + rank) return;
  const from = ((short ? "h" : "a") + rank) as Square;
  const to = ((short ? "f" : "d") + rank) as Square;
  const king = board.get(last.to), rook = board.get(to);
  if (king?.type !== "k" || king.color !== (rank === "1" ? "w" : "b") ||
      rook?.type !== "r" || rook.color !== king.color || board.get(from) || board.get(last.from)) return;
  return {from, to};
}
export type Ending = "mate"|"stalemate"|"repetition"|"material"|"fifty"|"resign"|"time"|"agreed"|"abandoned"|"record";
export type Result = { winner:Color|null; reason:Ending };
export const opposite = (side:Color):Color => side==="w"?"b":"w";

export function verdict(game:Chess):Result|null {
  if(game.isCheckmate())return {winner:opposite(game.turn()),reason:"mate"};
  if(game.isStalemate())return {winner:null,reason:"stalemate"};
  if(game.isInsufficientMaterial())return {winner:null,reason:"material"};
  if(game.isThreefoldRepetition())return {winner:null,reason:"repetition"};
  if(game.isDrawByFiftyMoves())return {winner:null,reason:"fifty"};
  return null;
}

export function parseMove(uci:string) {
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))throw Error("Invalid move");
  return {from:uci.slice(0,2) as Square,to:uci.slice(2,4) as Square,promotion:uci[4] as Promotion|undefined};
}

export function replay(start:string, moves:readonly string[], count=moves.length) {
  const game = new Chess(start);
  for(let i=0;i<count;i++)game.move(parseMove(moves[i]));
  return game;
}

export function notation(game:Chess, moves:readonly string[]):string[] {
  const copy = new Chess(game.fen());
  const san:string[]=[];
  for (const uci of moves) {
    try {san.push(copy.move(parseMove(uci)).san);} catch {break;}
  }
  return san;
}

export function importGame(text:string) {
  const raw=text.trim();
  if(!raw||raw.length>120000)throw Error("Expected one FEN position or one PGN game");
  const game=new Chess();
  if(/^[prnbqkPRNBQK1-8/]+ [wb] /.test(raw)) {
    game.load(raw);
  } else {
    game.loadPgn(raw);
    if(!game.history().length&&!game.getHeaders().FEN)throw Error("Empty game");
  }
  const history=game.history({verbose:true});
  if(history.length>1000)throw Error("Game too long");
  const start=history[0]?.before||game.fen();
  const initial=new Chess(start);
  // A valid position can never start with the non-moving king in check.
  const player=initial.turn();
  const otherKing=initial.findPiece({type:"k",color:opposite(player)})[0];
  if(!otherKing||initial.isAttacked(otherKing,player))throw Error("Illegal position");
  const rights=start.split(" ")[2];
  for(const [right,king,rook,color] of [
    ["K","e1","h1","w"],["Q","e1","a1","w"],["k","e8","h8","b"],["q","e8","a8","b"]
  ] as const){
    if(rights.includes(right)&&(initial.get(king)?.type!=="k"||initial.get(king)?.color!==color||
      initial.get(rook)?.type!=="r"||initial.get(rook)?.color!==color))throw Error("Invalid castling rights");
  }
  const headers=game.getHeaders();
  const name=(text:string|undefined,fallback:string)=>text&&text!=="?"?text.replace(/["\\\r\n]/g,"").slice(0,55):fallback;
  const score=headers.Result;
  const recorded:Result|null=score==="1-0"||score==="0-1"||score==="1/2-1/2"?
    {reason:"record",winner:score==="1-0"?"w":score==="0-1"?"b":null}:null;
  return {start,moves:history.map(move=>move.lan),white:name(headers.White,"White"),black:name(headers.Black,"Black"),ended:verdict(game)||recorded};
}

export function exportPgn(game:Chess, result:Result|null, white:string, black:string, date=Date.now()) {
  const copy=new Chess();
  copy.loadPgn(game.pgn());
  const score=!result?"*":result.winner==="w"?"1-0":result.winner==="b"?"0-1":"1/2-1/2";
  copy.setHeader("Event","Rookaxis Playground");
  copy.setHeader("Site","Rookaxis");
  copy.setHeader("White",white);
  copy.setHeader("Black",black);
  copy.setHeader("Date",new Date(date).toISOString().slice(0,10).replaceAll("-","."));
  copy.setHeader("Result",score);
  return copy.pgn({maxWidth:80});
}

export function soundFor(move:Move) {
  return move.san.endsWith("#")?"success":move.san.endsWith("+")?"check":move.captured?"capture":"move";
}

export function formatClock(ms:number) {
  const tenths=ms>0&&ms<10000;
  const s=tenths?Math.floor(ms/1000):Math.max(0,Math.ceil(ms/1000));
  return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")+(tenths?"."+Math.floor(ms/100)%10:"");
}
