import type { Square } from "./chess";
import { diagramTurn, exitBeat, mix, phase, point, type FilmFrame, type Reel } from "./game-film";

type XY = { x: number; y: number };
export type Project = (x: number, z: number) => XY;
export const checkInk = "#ffd292", guardInk = "#94f4ed", blockInk = "#ffc486";

// All rings, edges and traces are registered to the same camera as the pieces.
// Classic uses an orthographic projection. Studio supplies its live lens.
export function traceMate(c: CanvasRenderingContext2D, frame: FilmFrame, reel: Reel, still: boolean, project: Project) {
  const { diagram: net, beat } = frame;
  if (!net) return;
  const at = (square: Square, dx = 0, dz = 0) => {
    const { x, z } = point(square);
    return project(x + dx, z + dz);
  };
  const king = at(net.king);
  const time = still ? (beat < diagramTurn ? .3 : .93) : beat;
  const closing = phase(time, .375, .48);
  function tile(sq: Square, color: string, alpha: number, inset: number) {
    if (!alpha) return;
    c.save();
    c.globalAlpha = alpha;
    const d = .5 - inset;
    const corners = [at(sq, -d, -d), at(sq, d, -d), at(sq, d, d), at(sq, -d, d)];
    c.beginPath();
    corners.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    c.closePath();
    c.fillStyle = color + "28";
    c.fill();
    c.strokeStyle = "#0c1516ab"; c.lineWidth = 7; c.stroke();
    c.strokeStyle = color; c.lineWidth = 3.3; c.stroke();
    c.restore();
  }

  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  tile(net.king, "#ff846d", .98, .052);
  // The two attacks in a double check travel in separate time windows.
  net.checks.forEach((square, index) => {
    const start = .045 + index * .11;
    const amount = phase(time, start, start + .145);
    if (closing === 1 || !amount) return;
    const color = index ? guardInk : checkInk;
    tile(square, color, (1 - closing) * amount, .08);
    const origin = at(square);
    const knight = reel.final.some(v => v.square === square && v.type === "n");
    const middle = knight ? at(square, 0, point(net.king).z - point(square).z) : origin;
    const first = Math.hypot(origin.x - middle.x, origin.y - middle.y);
    const last = Math.hypot(king.x - middle.x, king.y - middle.y);
    const length = first + last;
    const progress = amount * length;
    const interpolate = (a: XY, b: XY, t: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
    const tip = progress < first ? interpolate(origin, middle, progress / first) :
      interpolate(middle, king, (progress - first) / last);
    c.save();
    c.globalAlpha = 1 - closing;
    c.beginPath(); c.moveTo(origin.x, origin.y);
    if (progress >= first) c.lineTo(middle.x, middle.y);
    c.lineTo(tip.x, tip.y);
    c.strokeStyle = "#0c1314c2"; c.lineWidth = 9; c.stroke();
    c.shadowColor = color; c.shadowBlur = 12;
    c.strokeStyle = color; c.lineWidth = 4; c.stroke();
    c.fillStyle = color;
    for (const p of [tip, origin]) {
      c.beginPath(); c.arc(p.x, p.y, 7, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  });
  net.exits.forEach(({ square, blocked }, index) => {
    const appear = phase(time, exitBeat(index) - .025, exitBeat(index) + .035);
    if (!appear) return;
    const color = blocked ? blockInk : guardInk;
    tile(square, color, appear, mix(.26, .049, appear));
    const p = at(square);
    // A bar marks an occupied square. A crosshair marks a guarded square.
    // The shapes are distinct even when the viewer cannot distinguish hues.
    const r = Math.max(10, Math.min(18, Math.abs(at(square, .45).x - p.x) * .37));
    c.save();
    c.translate(p.x, p.y + (blocked ? r * 1.17 : 0));
    c.scale(appear, appear);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = "#101614e8"; c.fill(); c.strokeStyle = color; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.lineWidth = 3.5;
    c.moveTo(-r * .48, 0); c.lineTo(r * .48, 0);
    if (!blocked) { c.moveTo(0, -r * .48); c.lineTo(0, r * .48); }
    c.stroke(); c.restore();
  });
  c.restore();
}
