import { Chess, parseMove, replay, type Color, type Move } from "./chess";
import type { MoveGrade } from "./review";
import { readStore, writeStore } from "./storage";

export const RETRY_LIMIT = 80;
const intervals = [1, 3, 7, 14, 30];
const minute = 60_000;
const misses = ["inaccuracy", "mistake", "blunder"] as const;
type Miss = typeof misses[number];

export type Retry = {
  fen: string;
  played: string;
  quality: Miss;
  line: string[];
  depth: number;
  due: number;
  stage: number;
  attempts: number;
  clean: number;
};

export const retryKey = (fen: string) => fen.split(" ").slice(0, 5).join(" ");
const integer = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;

function validRetry(item: unknown): item is Retry {
  if (!item || typeof item !== "object") return false;
  const v = item as Retry;
  if (typeof v.fen !== "string" || v.fen.length > 120 || typeof v.played !== "string" ||
      !misses.includes(v.quality) || !integer(v.stage, intervals.length) ||
      !integer(v.attempts, 1_000_000) || !integer(v.clean, v.attempts) || v.clean < v.stage ||
      !integer(v.due, 8e15) || !integer(v.depth, 255) ||
      !Array.isArray(v.line) || !v.line.length || v.line.length > 5 ||
      !v.line.every(m => typeof m === "string") || v.line[0] === v.played) return false;
  try {
    const start = new Chess(v.fen);
    if (start.fen() !== v.fen || start.isGameOver()) return false;
    start.move(parseMove(v.played));
    replay(v.fen, v.line);
    return true;
  } catch { return false; }
}

// Keep only the position and the reviewed moves. No player or account data.
export function readRetries(value: unknown = readStore("retries", [])): Retry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, RETRY_LIMIT).filter((item): item is Retry => {
    if (!validRetry(item)) return false;
    const key = retryKey(item.fen);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function reviewedPositions(grades: MoveGrade[], history: Move[], side?: Color) {
  const entries = new Map<string, Retry>();
  for (const grade of grades) {
    if ((side && grade.color !== side) || !misses.includes(grade.quality as Miss)) continue;
    const move = history[grade.ply - 1];
    if (!move || move.lan !== grade.uci || grade.best !== grade.before.moves[0]) continue;
    const key = retryKey(move.before);
    if (entries.has(key)) continue;
    const item: Retry = {
      fen: move.before, played: move.lan, quality: grade.quality as Miss,
      line: grade.before.moves.slice(0, 5), depth: grade.before.depth,
      due: 0, stage: 0, attempts: 0, clean: 0
    };
    if (validRetry(item)) entries.set(key, item);
    if (entries.size === RETRY_LIMIT) break;
  }
  return [...entries.values()];
}

// Adding a game twice must never wipe recall history or postpone due positions.
export function mergeRetries(existing: Retry[], incoming: Retry[]) {
  const old = new Map(existing.map(v => [retryKey(v.fen), v]));
  const result = new Map<string, Retry>();
  for (const v of incoming) {
    const key = retryKey(v.fen), previous = old.get(key);
    if (!previous && old.size >= RETRY_LIMIT) continue;
    if (!previous) old.set(key, v);
    result.set(key, previous ? { ...previous, fen: v.fen, played: v.played,
      quality: v.quality, line: v.line, depth: v.depth } : v);
  }
  for (const [key, v] of old) if (!result.has(key)) result.set(key, v);
  return [...result.values()];
}

export function writeRetries(items: Retry[]) {
  return writeStore("retries", items.length ? items : null);
}

export function scheduleRetry(v: Retry, clean: boolean, now: number): Retry {
  // Extra practice before the scheduled time cannot advance a card early.
  const stage = clean ? (v.due > now ? v.stage : Math.min(v.stage + 1, intervals.length)) : 0;
  const due = !clean ? now + 10 * minute : v.due > now ? v.due : now + intervals[stage - 1] * 1440 * minute;
  return { ...v, stage, due, attempts: v.attempts + 1, clean: v.clean + Number(clean) };
}

export function tryRetry(v: Retry, uci: string) {
  const game = new Chess(v.fen);
  const move = game.move(parseMove(uci));
  return { move, accepted: move.lan === v.line[0] || game.isCheckmate() };
}
