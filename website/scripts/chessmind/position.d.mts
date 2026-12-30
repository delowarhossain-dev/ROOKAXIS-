import type { Chess } from "chess.js";

export type Terminal = "checkmate" | "stalemate" | "insufficient-material" | "fifty-move" | "repetition";
export type Ply = { uci:string; san:string };
export function studyPosition(fen:string): Chess;
export function terminalPosition(board:Chess): Terminal | null;
export function legalPv(fen:string, moves:string[]): Ply[] | null;
export function normalizePgn(pgn:string): {start:string; moves:string[]; positions:number};
