import { Chess, type Color, type Move, type PieceSymbol, type Square } from "./chess";
import type { MoveGrade } from "./review";
import { mateNet } from "./finish";

export type Man = { type: PieceSymbol; color: Color; square: Square };
export type Shot = {
  move: Move;
  ply: number;
  number: number;
  cast: Man[];
  taken?: Square;
  rook?: { from: Square; to: Square };
  check?: Square;
  grade?: MoveGrade;
  start: number;
  span: number;
  land: number;
  close: boolean;
};
export type Reel = {
  shots: Shot[];
  final: Man[];
  end: number;
  duration: number;
  complete: boolean;
  question?: { start: number; span: number; seconds: number };
  diagram?: { span: number; net: ReturnType<typeof mateNet> };
};

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(v: number) { const t = clamp(v); return t * t * (3 - 2 * t); }
export const phase = (t: number, from: number, to: number) => ease((t - from) / (to - from));
export const point = (sq: Square) => ({ x: sq.charCodeAt(0) - 100.5, z: 4.5 - Number(sq[1]) });
export const notationFor = (s: Shot) => s.number + (s.move.color === "w" ? ". " : "… ") + s.move.san;
const men = (fen: string) => new Chess(fen).board().flat().filter(m => m !== null);

// Keep the original ply and full move number when cutting a short film out
// of a longer game. No inference from the starting side or starting move.
export function direct(history: Move[], grades: MoveGrade[] = [], from = 0, to = history.length): Reel {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > history.length || from >= to)
    throw Error("Select a move to replay");
  let time = 2.25;
  const shots = history.slice(from, to).map((move, index): Shot => {
    const ply = from + index + 1;
    const label = grades[ply - 1];
    const grade = label?.ply === ply && label.uci === move.lan && label.color === move.color && label.san === move.san ? label : undefined;
    const cast = men(move.before);
    const taken = move.isEnPassant() ? (move.to[0] + move.from[1]) as Square : move.captured ? move.to : undefined;
    const rank = move.from[1];
    const rook = move.isKingsideCastle() || move.isQueensideCastle() ? {
      from: ((move.isKingsideCastle() ? "h" : "a") + rank) as Square,
      to: ((move.isKingsideCastle() ? "f" : "d") + rank) as Square
    } : undefined;
    const check = /[+#]$/.test(move.san) ? cast.find(p => p.type === "k" && p.color !== move.color)?.square : undefined;
    const critical = grade?.quality === "brilliant" || grade?.quality === "blunder";
    const final = ply === to;
    const span = move.promotion ? 2.85 : final || check || critical ? 2.32 : rook ? 2.18 : taken ? 1.9 : 1.56;
    const start = time;
    time += span;
    return {
      move, ply, number: Number(move.before.split(" ")[5]), cast, taken, rook, check, grade, start, span,
      land: start + span * (move.promotion ? .72 : rook ? .7 : .63),
      close: !!(taken || rook || move.promotion || critical || final || index % 4 === 2)
    };
  });
  return { shots, final: men(history[to - 1].after), end: time, duration: time + 2.8, complete: to === history.length };
}

// Keep the thinking interval in real seconds at every film speed. Only the
// last shot moves in time, so the first frame, cuts and ply indices survive.
export function withQuestion(reel: Reel, seconds: 5 | 10, speed: number): Reel {
  const last = reel.shots.at(-1)!;
  if (reel.question || reel.diagram || !reel.complete || !last.move.san.endsWith("#") || !Number.isFinite(speed) || speed <= 0 ||
      (seconds !== 5 && seconds !== 10))
    throw Error("A puzzle cut needs a final checkmate and a playback speed");
  const span = seconds * speed;
  const answer = { ...last, start: last.start + span, land: last.land + span };
  return {
    ...reel, question: { start: last.start, span, seconds },
    shots: [...reel.shots.slice(0, -1), answer], end: reel.end + span, duration: reel.duration + span
  };
}

// The analysis plate sits between the last move and the score. Keep the
// thinking time and explanation readable at every move playback speed.
export const diagramSeconds = 6;
export const checkHold = .33;
export const exitHold = .91;
export function withExplanation(reel: Reel, speed: number): Reel {
  const move = reel.shots.at(-1)!.move;
  const game = new Chess(move.after);
  if (!reel.complete || reel.diagram || !game.isCheckmate() || !Number.isFinite(speed) || speed <= 0)
    throw Error("A diagram needs a completed checkmate");
  const span = diagramSeconds * speed;
  return { ...reel, diagram: { span, net: mateNet(game) }, duration: reel.duration + span };
}

export const diagramTurn = .42;
export const exitBeat = (index: number) => .49 + .039 * index;

export function retimeFilm(reel: Reel, time: number, speed: number, next: number) {
  const elapsed = (start: number, span: number) => Math.min(Math.max(time - start, 0), span);
  const locked = (reel.question ? elapsed(reel.question.start, reel.question.span) : 0) +
    (reel.diagram ? elapsed(reel.end, reel.diagram.span) : 0);
  return time + locked * (next / speed - 1);
}

export function frameAt(reel: Reel, time: number) {
  const t = Math.min(reel.duration, Math.max(0, time));
  const shots = reel.shots;
  let lo = 0, hi = shots.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (shots[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  const cue = reel.question;
  const question = !!cue && t >= cue.start && t < cue.start + cue.span;
  if (question) lo = shots.length - 1;
  const shot = shots[lo], intro = !question && t < shots[0].start, outro = t >= reel.end;
  const p = clamp((t - shot.start) / shot.span);
  const resultAt = reel.end + (reel.diagram?.span ?? 0);
  const diagram = reel.diagram && outro && t < resultAt ? reel.diagram.net : undefined;
  const beat = question ? (t - cue.start) / cue.span :
    intro ? t / Math.min(shots[0].start, cue?.start ?? Infinity) :
    diagram ? (t - reel.end) / reel.diagram!.span :
    outro ? (t - resultAt) / (reel.duration - resultAt) : p;
  const ply = shot.ply - Number(t < shot.land);
  const remaining = question ? Math.max(1, Math.ceil((1 - beat) * cue.seconds - 1e-8)) : 0;
  return { shot, intro, outro, question, diagram, remaining, p, beat, ply, index: lo };
}
export type FilmFrame = ReturnType<typeof frameAt>;
export type Pose = Omit<Man, "square"> & { x: number; z: number; y: number; size: number; tilt: number };

// Sampling by absolute time gives seek, backwards stepping and offline video
// exactly the same motion. No animation depends on a previous rendered frame.
export function choreography(reel: Reel, frame: FilmFrame, reduced: boolean): Pose[] {
  const { shot, intro, outro, ply } = frame;
  const { move, cast, rook, taken } = shot;
  const p = reduced ? Number(ply === shot.ply) : frame.p;
  const actors: Pose[] = [];
  const action = !intro && !outro && !frame.question;
  for (const piece of outro ? reel.final : cast) {
    const { type, color, square } = piece;
    const pos = point(square);
    const actor = { ...pos, type, color, y: 0, size: 1, tilt: 0 };
    if (action && (square === move.from || square === rook?.from)) {
      const castle = square !== move.from;
      const target = point(castle ? rook!.to : move.to);
      const q = castle ? phase(p, .32, .70) : phase(p, .11, move.promotion ? .49 : rook ? .48 : .63);
      const lift = Math.sin(q * Math.PI);
      actor.x = mix(pos.x, target.x, q);
      actor.z = mix(pos.z, target.z, q);
      actor.y = lift * (castle ? 1.72 : type === "n" ? 1.16 : taken ? .69 : .27);
      actor.tilt = lift * (target.x - pos.x) * .034;
      if (move.promotion) {
        const change = phase(p, .49, .72);
        if (change < .5) actor.size = 1 - change * 2;
        else {
          actor.type = move.promotion;
          actor.size = (change - .5) * 2;
        }
        actor.y += .52 * Math.sin(Math.PI * change);
      }
    } else if (action && square === taken) {
      const vanish = phase(p, .21, move.promotion ? .39 : .50);
      actor.size = 1 - vanish * vanish;
      actor.tilt = -.66 * vanish;
      actor.y = .67 * vanish;
    }
    if (actor.size > .001) actors.push(actor);
  }
  return actors;
}

export type Effect = { time: number; kind: "open" | "slide" | "take" | "wood" | "check" | "crown" | "tick"; pan: number };
export function soundTrack(reel: Reel, flip = false) {
  const list: Effect[] = [{ time: .03, kind: "open", pan: -.18 }];
  for (const shot of reel.shots) {
    const { move, start, span, taken, rook, check, land } = shot;
    if (reel.question && shot === reel.shots.at(-1)) {
      const cue = reel.question;
      for (let i = 0; i < cue.seconds; i++)
        list.push({ time: cue.start + i * cue.span / cue.seconds, kind: "tick", pan: i % 2 ? .18 : -.18 });
    }
    const pan = point(move.to).x * .19;
    list.push({ time: start + .10 * span, kind: "slide", pan: point(move.from).x * .19 });
    if (taken) list.push({ time: start + .37 * span, kind: "take", pan: point(taken).x * .19 });
    if (rook || move.promotion) list.push({ time: start + .48 * span, kind: "wood", pan });
    list.push({ time: land, kind: move.promotion ? "crown" : "wood", pan: rook ? point(rook.to).x * .19 : pan });
    if (check) list.push({ time: land + .08, kind: "check", pan: point(check).x * .19 });
  }
  list.push({ time: reel.end, kind: "open", pan: .14 });
  if (reel.diagram) {
    const { net, span } = reel.diagram;
    net.checks.forEach((square, i) => list.push({
      time: reel.end + span * (.06 + .11 * i), kind: "check", pan: point(square).x * .19
    }));
    list.push({ time: reel.end + span * diagramTurn, kind: "slide", pan: point(net.king).x * .19 });
    net.exits.forEach(({square}, i) => list.push({
      time: reel.end + span * exitBeat(i), kind: "tick", pan: point(square).x * .19
    }));
    list.push({ time: reel.end + span, kind: "open", pan: .14 });
  }
  return flip ? list.map(hit => ({ ...hit, pan: -hit.pan })) : list;
}
