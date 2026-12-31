import { Chess, DEFAULT_POSITION, importGame, parseMove, type Move } from "./chess";
import { findFinish, type Finish } from "./finish";
import type { RecordGame } from "./match";
import type { Recall } from "./recall";
import type { LibraryGame } from "./saved-review";

// Preserve the published lesson numbers as new films are released.
export const FINISH_TRAINING = 90;
export type FinishFilter = "all" | "won" | "lost";
type Example = { game: RecordGame; finish: Finish };
export type FinishCard = { key: string; examples: Example[]; recall?: Recall };

export function finishResult({ game, finish }: Example) {
  if (!game.side || (game.kind !== "online" && game.kind !== "bot")) return "shared";
  return game.side === finish.played.color ? "won" : "lost";
}

// Rebuild on demand. Move text, names and positions stay in the original
// archive. Yield even inside long games so that navigating away cancels work.
export async function collectFinishes(games: LibraryGame[], signal?: AbortSignal) {
  const positions = new Map<string, FinishCard>();
  let until = performance.now() + 8;
  for (const game of games.slice(0, 100)) {
    if (signal?.aborted) return [];
    if (game.ended?.reason !== "mate" || !game.moves.length || game.moves.length > 1500) continue;
    try {
      if (game.start !== DEFAULT_POSITION) importGame(game.start);
      const board = new Chess(game.start);
      let last: Move | undefined;
      for (const uci of game.moves) {
        if (performance.now() >= until) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          if (signal?.aborted) return [];
          until = performance.now() + 8;
        }
        // An account game can continue after a claimable repetition.
        if (board.isInsufficientMaterial()) { last = undefined; break; }
        last = board.move(parseMove(uci));
        if (last.lan !== uci) { last = undefined; break; }
      }
      const finish = findFinish(last, game.ended);
      if (!finish) continue;
      // Move counters do not change which moves deliver immediate mate.
      const key = finish.fen.split(" ").slice(0, 4).join(" ");
      const card: FinishCard = positions.get(key) ?? { key, examples: [] };
      card.examples.push({ game, finish });
      if ((game.finishRecall?.attempts ?? 0) > (card.recall?.attempts ?? 0)) card.recall = game.finishRecall;
      positions.set(key, card);
    } catch { /* A single damaged record must not hide other games. */ }
  }
  return [...positions.values()];
}

export function finishQueue(cards: FinishCard[], filter: FinishFilter, now: number) {
  return cards.flatMap(card => {
    const example = card.examples.find(item => filter === "all" || finishResult(item) === filter);
    return example ? [{ ...card, ...example }] : [];
  }).sort((a, b) => {
    // Overdue, unseen, then extra practice. Preserve archive order on ties.
    const rank = (v: FinishCard) => !v.recall ? 1 : v.recall.due <= now ? 0 : 2;
    return rank(a) - rank(b) || (a.recall?.due ?? 0) - (b.recall?.due ?? 0);
  });
}

export type FinishQuestion = ReturnType<typeof finishQueue>[number];
