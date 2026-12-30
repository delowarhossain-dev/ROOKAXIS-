import { Chess, parseMove } from "./chess";
import { isPagesPreview } from "./platform";
import type { Engine } from "./engine";
import { buildCoaching, knowledgeInfo, type Intent, type Lesson, type StudyLanguage } from "../scripts/chessmind/knowledge.mjs";
import { legalPv, studyPosition, terminalPosition, type Ply } from "../scripts/chessmind/position.mjs";

export type Line = Ply & {cp:number; mate?:number; pv:Ply[]};
export type Answer = {
  fen:string;
  turn:string;
  terminal:string|null;
  engine:{name:string;depth:number;lines:Line[]};
  policy:{name:string;version:string;candidates:(Ply & {probability:number})[]}|null;
  coaching:Lesson;
  trace:{requestId:string;elapsedMs:number;legalMoves:number;knowledgeVersion:string};
};
export type { Intent, StudyLanguage };

// Static Pages is the one deployment without a study service. Never switch on a failed
// request, a fair-play response, a query parameter or a user preference.
export function usesDeviceStudy(host:string, endpoint?:string) {
  return isPagesPreview(host) && !endpoint?.trim();
}

export async function deviceStudy(
  game:Chess, engine:Pick<Engine,"search">, locale:StudyLanguage, intent:Intent,
  signal:AbortSignal, onDepth?:(depth:number)=>void
):Promise<Answer> {
  signal.throwIfAborted();
  const before = performance.now();
  const board = studyPosition(game.fen());
  const fen = board.fen();
  const terminal = terminalPosition(board) ?? (game.isThreefoldRepetition() ? "repetition" : null);
  let depth = 0;
  let lines:Line[] = [];
  if (!terminal) {
    const result = await engine.search({
      fen, depth:16, time:950, lines:3, signal,
      progress:rows => { if (!signal.aborted && rows[0]) onDepth?.(rows[0].depth); }
    });
    signal.throwIfAborted();
    lines = result.lines.map(line => {
      const pv = legalPv(fen, line.moves);
      if (!pv?.length) throw Error("The engine returned an invalid continuation.");
      return { ...pv[0], cp:line.cp, ...(line.mate == null ? {} : {mate:line.mate}), pv };
    });
    if (!lines.length) throw Error("No legal engine lines were found.");
    depth = Math.min(...result.lines.map(line => line.depth));
  }
  const coaching = buildCoaching({fen, locale, intent, lines, terminal});
  return {
    fen, turn:board.turn(), terminal, engine:{name:"Stockfish 19", depth, lines}, policy:null, coaching,
    trace:{requestId:"device-" + Date.now(), elapsedMs:Math.round(performance.now()-before),
      legalMoves:board.moves().length, knowledgeVersion:knowledgeInfo.version}
  };
}

// Precompute legal intermediate positions once. A preview never edits the study or
// depends on the accuracy of supplied SAN. Invalid continuations stay off the board.
export function previewLine(fen:string, line:Line) {
  const moves = line.pv.map(row => row.uci);
  const pv = legalPv(fen,moves);
  if (!pv?.length || pv[0].uci !== line.uci) return null;
  const board = new Chess(fen);
  return pv.map(({uci}) => board.move(parseMove(uci)));
}
