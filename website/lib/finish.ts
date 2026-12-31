import { Chess, opposite, parseMove, verdict, type Move, type Result, type Square } from "./chess";

export type Finish = { fen: string; played: Move; number: number };

// Never infer a puzzle from a score, a PGN tag or a claimed checkmate alone.
// The exact FEN retains en passant, castling rights and the fullmove number.
export function findFinish(last: Move | undefined, result: Result | null): Finish | undefined {
  if (!last || result?.reason !== "mate" || result.winner !== last.color) return;
  try {
    const game = new Chess(last.before);
    if (game.isGameOver()) return;
    const played = game.move(parseMove(last.lan));
    if (played.lan !== last.lan || played.color !== last.color || played.after !== last.after || !game.isCheckmate()) return;
    return { fen: played.before, played, number: Number(played.before.split(" ")[5]) };
  } catch { return; }
}

export type Exit = { square: Square; blocked: boolean; guards: Square[] };

// Examine each flight square with the checked king lifted. A king on its
// original square can hide a sliding attack on a square behind it.
export function mateNet(game: Chess) {
  const side = game.turn(), attacker = opposite(side);
  const king = game.findPiece({ type: "k", color: side })[0];
  const checks = game.attackers(king, attacker);
  const board = new Chess(game.fen());
  board.remove(king);
  const exits: Exit[] = [];
  for (let rank = Number(king[1]) + 1; rank >= Number(king[1]) - 1; rank--) {
    for (let file = king.charCodeAt(0) - 1; file <= king.charCodeAt(0) + 1; file++) {
      if (file < 97 || file > 104 || rank < 1 || rank > 8) continue;
      const square = (String.fromCharCode(file) + rank) as Square;
      if (square === king) continue;
      const blocked = board.get(square)?.color === side;
      exits.push({ square, blocked, guards: blocked ? [] : board.attackers(square, attacker) });
    }
  }
  return { king, checks, exits };
}

export function tryFinish(finish: Finish, uci: string) {
  const game = new Chess(finish.fen);
  let move: Move;
  try { move = game.move(parseMove(uci)); }
  catch { return; }
  if (move.lan !== uci) return;
  const end = verdict(game);
  const mate = end?.reason === "mate";
  const replies = end ? [] : game.moves({ verbose: true });
  // This is a single legal counterexample, with no claim of engine strength.
  const reply = replies.find(m => m.piece === "k") ?? replies.find(m => m.captured) ?? replies[0];
  return {
    move, end, mate, reply, check: game.isCheck(), net: mate ? mateNet(game) : undefined,
    original: move.lan === finish.played.lan
  };
}

export type FinishAttempt = NonNullable<ReturnType<typeof tryFinish>>;
