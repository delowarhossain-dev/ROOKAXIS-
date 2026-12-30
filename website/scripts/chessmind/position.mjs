import { Chess } from "chess.js";

export function studyPosition(fen) {
  if(typeof fen!=="string"||fen.length>160||/[\r\n\0]/.test(fen))throw Error("Enter a valid standard chess FEN.");
  const board=new Chess(fen);
  const other=board.turn()==="w"?"b":"w";
  const king=board.findPiece({type:"k",color:other})[0];
  if(!king||board.isAttacked(king,board.turn()))throw Error("The non-moving king cannot be in check.");
  const fields=fen.trim().split(/\s+/);
  if(fields.length!==6||Number(fields[4])>10000||Number(fields[5])>100000)throw Error("Invalid FEN counters.");
  for(const [right,kingSquare,rookSquare,color] of [["K","e1","h1","w"],["Q","e1","a1","w"],["k","e8","h8","b"],["q","e8","a8","b"]]) {
    if(fields[2].includes(right)&&[ [kingSquare,"k"],[rookSquare,"r"] ].some(([square,type])=>board.get(square)?.type!==type||board.get(square)?.color!==color))throw Error("Castling rights do not match the pieces.");
  }
  return board;
}

export function terminalPosition(board) {
  if(board.isCheckmate())return "checkmate";
  if(board.isStalemate())return "stalemate";
  if(board.isInsufficientMaterial())return "insufficient-material";
  if(board.isDrawByFiftyMoves())return "fifty-move";
  return null;
}

export function normalizePgn(pgn) {
  if(typeof pgn!=="string"||!pgn.trim()||Buffer.byteLength(pgn)>32768)throw Error("Provide one PGN game under 32 KiB.");
  // A contribution contains one main line. Comments, player names and headers
  // are never retained, and cannot become prompts or training instructions.
  const board=new Chess();
  board.loadPgn(pgn,{strict:true});
  const history=board.history({verbose:true});
  if(history.length<4||history.length>500)throw Error("A training game needs between 4 and 500 half-moves.");
  const start=studyPosition(history[0].before).fen();
  const replay=new Chess(start),moves=[];
  for(const move of history){
    if(terminalPosition(replay)||replay.isThreefoldRepetition())throw Error("The PGN continues after the game ended.");
    moves.push(replay.move({from:move.from,to:move.to,promotion:move.promotion}).lan);
  }
  return {start,moves,positions:moves.length};
}
