import { shapes } from "../components/ChessPieceSvg";
import { choreography, clamp, diagramTurn, frameAt, phase, point, type FilmFrame, type Reel, type Shot } from "./game-film";
import { blockInk, checkInk, guardInk, traceMate } from "./film-diagram";
import type { createReplayStage } from "./replay-stage";
import type { palettes } from "./studio-set";
import { qualityNames, qualitySymbols } from "./review";

type Studio = Awaited<ReturnType<typeof createReplayStage>>;
export type Look = {
  white: string;
  black: string;
  result?: { title: string; score: string; description: string };
  flip: boolean;
  still: boolean;
  bn: boolean;
  theme: keyof typeof palettes;
  names: boolean;
};
const ink = "#0a0c09", ivory = "#f5f5eb", lime = "#c2f754";
const pad = (n: number) => String(n).padStart(2, "0");
const paths = new Map<string, Path2D>();
function shape(path: string) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  return paths.get(path)!;
}
type Surface = CanvasRenderingContext2D;

function flat(ctx: Surface, width: number, height: number, reel: Reel, frame: FilmFrame, look: Look) {
  const portrait = height > width, side = portrait ? width * .81 : height * .805;
  const x = width * (portrait ? .5 : .68), y = height * (portrait ? .598 : .507);
  const sign = look.flip ? -1 : 1;
  const { shot, intro, ply } = frame;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side / 8, side / 8);
  ctx.fillStyle = "#34372f";
  ctx.fillRect(-4.09, -4.09, 8.18, 8.18);
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#637462" : "#d2d2b7";
    ctx.fillRect(i % 8 - 4, Math.floor(i / 8) - 4, 1.003, 1.003);
  }
  if (!intro && !frame.question && !frame.diagram) {
    for (const square of [shot.move.from, shot.move.to, shot.check]) {
      if (!square || (square === shot.check && ply < shot.ply)) continue;
      const pos = point(square);
      ctx.fillStyle = square === shot.check ? "#ed815a" : square === shot.move.from ? "#c4f74777" : "#baf049ce";
      ctx.fillRect(sign * pos.x - .5, sign * pos.z - .5, 1, 1);
    }
  }
  ctx.lineJoin = ctx.lineCap = "round";
  for (const p of choreography(reel, frame, look.still).sort((a, b) => a.y - b.y)) {
    ctx.save();
    ctx.translate(sign * p.x, sign * p.z - p.y * .16);
    const scale = (1 + p.y * .14) * p.size / 48;
    ctx.scale(scale, scale);
    ctx.rotate(p.tilt);
    ctx.translate(-24, -24);
    const [outside, detail] = shapes[p.type];
    ctx.strokeStyle = "#151713";
    ctx.lineWidth = 1.95;
    ctx.fillStyle = p.color === "w" ? "#fffef9" : "#22251f";
    ctx.fill(shape(outside)); ctx.stroke(shape(outside));
    if (p.type === "q") for (const [px, py] of [[7,12],[15,9],[24,6],[33,9],[41,12]]) {
      ctx.beginPath(); ctx.arc(px, py, 2.45, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    }
    ctx.strokeStyle = p.color === "w" ? "#171a15" : "#efefe2";
    ctx.lineWidth = p.color === "w" ? 1.85 : 1.45;
    ctx.stroke(shape(detail));
    ctx.restore();
  }
  ctx.restore();
  if (frame.diagram) traceMate(ctx, frame, reel, look.still, (file, rank) =>
    ({ x: x + sign * file * side / 8, y: y + sign * rank * side / 8 }));
}

const pieces = { k: ["King", "রাজা"], q: ["Queen", "মন্ত্রী"], p: ["Pawn", "বোড়ে"], b: ["Bishop", "হাতি"], r: ["Rook", "নৌকা"], n: ["Knight", "ঘোড়া"] };
function occupant(reel: Reel, square: string, bn: boolean) {
  const man = reel.final.find(piece => piece.square === square);
  return man ? pieces[man.type][Number(bn)] + " " + square : square;
}

// The canvas is decorative to screen readers. Describe the same stage of
// the explanation on the seek control, without revealing a future frame.
export function describeDiagram(reel: Reel, frame: FilmFrame, bn: boolean) {
  const { diagram } = frame;
  if (!diagram) return "";
  const name = (square: string) => occupant(reel, square, bn);
  if (frame.beat < diagramTurn) {
    const attackers = diagram.checks.map(name).join(bn ? " ও " : " and ");
    return bn ? diagram.king + " ঘরে চেক দিচ্ছে " + attackers : attackers + " checking " + diagram.king;
  }
  return diagram.exits.map(({square, blocked, guards}) => {
    if (blocked) return bn ? name(square) + " পথ আটকে রেখেছে" : name(square) + " blocks the king";
    const defenders = guards.map(name).join(", ");
    return bn ? square + " পাহারা দিচ্ছে " + defenders : square + " guarded by " + defenders;
  }).join(bn ? "। " : ". ");
}

export function shotText(shot: Shot, bn: boolean) {
  const { move, rook, check, taken } = shot;
  return (move.san.endsWith("#") ? ["Checkmate", "কিস্তিমাত"] :
    move.promotion ? ["Promotion", "প্রমোশন"] : move.isEnPassant() ? ["En passant", "এন পাসাঁ"] :
    rook ? ["Castling", "ক্যাসলিং"] : check ? ["Check", "কিস্তি"] : taken ? ["Capture", "ঘুঁটি ধরা"] :
    pieces[move.piece])[Number(bn)];
}

function families() {
  const root = getComputedStyle(document.documentElement);
  const get = (name: string) => root.getPropertyValue("--" + name).trim();
  return {
    display: [get("tight"), get("bengali"), "sans-serif"].filter(Boolean).join(","),
    serif: [get("instrument"), "Georgia", "serif"].filter(Boolean).join(","),
    mono: [get("plex"), get("bengali"), "monospace"].filter(Boolean).join(",")
  };
}

export async function filmFonts() {
  const fonts = families();
  await Promise.allSettled([
    document.fonts.load("500 64px " + fonts.display, "Rookaxis সাদা"),
    document.fonts.load("italic 400 64px " + fonts.serif),
    document.fonts.load("500 24px " + fonts.mono)
  ]);
}

export function compositor(canvas: HTMLCanvasElement, studio: Studio | undefined, fallback: () => void) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("Canvas unavailable");
  const font = families();
  let stage = studio;
  const c = ctx;
  const draw = (reel: Reel, time: number, look: Look) => {
    const { bn, still, flip, theme } = look;
    const { width, height } = canvas;
    const portrait = height > width, W = portrait ? 960 : 1600, H = portrait ? 1200 : 900;
    const frame = frameAt(reel, time);
    const { shot, beat, intro, outro, question, diagram, remaining, p } = frame;
    const { move, grade } = shot;
    const t = (en: string, bengali: string) => bn ? bengali : en;
    const name = (white: boolean) => {
      const raw = (white ? look.white : look.black).trim();
      return !look.names || !raw || raw === (white ? "White" : "Black") ?
        (white ? t("White", "সাদা") : t("Black", "কালো")) : raw;
    };
    const left = portrait ? 57 : 76, right = W - left;
    c.setTransform(width / W, 0, 0, height / H, 0, 0);
    const cx = W * (portrait ? .55 : .69), cy = H * (portrait ? .59 : .54);
    const background = c.createRadialGradient(cx, cy, 0, cx, cy, H * .74);
    background.addColorStop(0, intro ? "#47503e" : "#31382c");
    background.addColorStop(.5, "#171b15"); background.addColorStop(1, ink);
    c.fillStyle = background; c.fillRect(0, 0, W, H);
    if (intro) {
      c.save();
      c.translate(cx, cy);
      for (let j = 0; j < 3; j++) {
        c.rotate((still ? 0 : .11 * beat) + j * .37);
        c.strokeStyle = j === 1 ? "#c3f95272" : "#eeeece30"; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(0, 0, H * .49, H * .33, -.57, .16, 5.82); c.stroke();
      }
      c.restore();
    }
    if (stage) {
      try { c.drawImage(stage.draw(width, height, reel, frame, flip, still, theme), 0, 0, W, H); }
      catch { stage = undefined; fallback(); }
    }
    if (!stage) flat(c, W, H, reel, frame, look);
    // A puzzle needs all 64 squares at full contrast, including the far rank.
    if (stage && diagram) {
      const lens = stage;
      traceMate(c, frame, reel, still, (x, z) => {
        const pos = lens.project(x, z);
        return { x: pos.x * W, y: pos.y * H };
      });
    }
    if (stage && !question) {
      const veil = c.createLinearGradient(0, 0, portrait ? 0 : W, portrait ? H : 0);
      veil.addColorStop(0, ink); veil.addColorStop(portrait ? (diagram ? .216 : .12) : (diagram ? .305 : .17), "#090b09f5");
      veil.addColorStop(portrait ? .27 : .34, "#090b0977"); veil.addColorStop(portrait ? .36 : .53, "#090b0900");
      c.fillStyle = veil; c.fillRect(0, 0, W, H);
    }
    if (shot.close && !intro && !outro && !question && !still && stage) {
      const bottom = c.createLinearGradient(0, 0, 0, H);
      bottom.addColorStop(0, "#050806a9"); bottom.addColorStop(.14, "#05080600");
      bottom.addColorStop(.78, "#05080600"); bottom.addColorStop(1, "#050806c0");
      c.fillStyle = bottom; c.fillRect(0, 0, W, H);
    }
    function text(value: string, x: number, y: number, size: number, color: string, face: keyof typeof font, max: number, align: CanvasTextAlign = "left") {
      const bengali = /[\u0980-\u09ff]/.test(value);
      if (bengali && face === "serif") face = "display";
      const line = value.replace(/[\r\n\t]+/g, " ");
      const format = (px: number) => {
        c.font = (face === "serif" ? "italic 400 " : "500 ") + px + "px " + font[face];
        c.letterSpacing = (bengali ? 0 : face === "mono" ? .03 * px : face === "serif" ? -.022 * px : -.05 * px) + "px";
      };
      format(size);
      const width = c.measureText(line).width;
      if (width > max) format(Math.max(size * .53, size * max / width));
      let valueToDraw = line;
      if (width > max && c.measureText(line).width > max) {
        const chars = Array.from(line);
        let lo = 1, hi = chars.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (c.measureText(chars.slice(0, mid).join("") + "…").width > max) hi = mid - 1;
          else lo = mid;
        }
        valueToDraw = chars.slice(0, lo).join("").trimEnd() + "…";
      }
      c.fillStyle = color; c.textAlign = align; c.textBaseline = "alphabetic";
      c.fillText(valueToDraw, x, y, max);
    }
    function line(x0: number, y0: number, x1: number, y1: number, color: string, weight: number) {
      c.strokeStyle = color; c.lineWidth = weight; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    const top = portrait ? 67 : 58;
    c.fillStyle = lime;
    c.beginPath(); c.arc(left + 6, top - 7, 6.2, 0, 2 * Math.PI); c.fill();
    text("ROOKAXIS", left + 27, top, portrait ? 24 : 21, ivory, "mono", 234);
    const replay = t("REPLAY", "পুনরায় দেখুন");
    const status = diagram ? t("WHY MATE?", "কেন মাত?") : question ? t("YOUR MOVE", "আপনার চাল") : intro ? (reel.question ? t("PUZZLE","ধাঁধা") : replay) : outro ? (look.result && reel.complete ? t("RESULT", "ফলাফল") : replay) :
      pad(frame.index + 1) + "   /   " + pad(reel.shots.length);
    text(status, right, top, portrait ? 25 : 21, ivory, "mono", 330, "right");
    const appear = still || question ? 1 : diagram ? .45 + .55 * phase(beat, 0, .08) :
      intro ? .92 + .08 * phase(beat, 0, .25) : .33 + .67 * phase(beat, 0, outro ? .27 : .18);
    const offset = (1 - appear) * 46;
    c.save(); c.globalAlpha = appear;
    c.translate(0, offset);
    if (diagram) {
      const second = beat >= diagramTurn;
      const attacks = diagram.checks.length > 1 ? t("Double check", "জোড়া চেক") : t("Check", "চেক");
      const title = second ? t("No escape", "পথ বন্ধ") : attacks;
      if (!still) c.globalAlpha *= .26 + .74 * phase(Math.abs(beat - diagramTurn), .002, .052);
      text(title, left, portrait ? 201 : 352, portrait ? 77 : 102, ivory, "display", portrait ? 418 : 465);
      if (second) {
        const counts = [diagram.exits.filter(e => e.blocked).length, diagram.exits.filter(e => !e.blocked).length];
        const rows = [t("Own pieces", "নিজের ঘুঁটি"), t("Guarded", "প্রহরায়")];
        rows.forEach((row, i) => {
          const color = i ? guardInk : blockInk;
          const x = portrait ? W * .54 : left, y = (portrait ? 150 : 459) + i * (portrait ? 67 : 75);
          c.beginPath(); c.arc(x + 17, y - 11, 16, 0, Math.PI * 2);
          c.strokeStyle = color; c.lineWidth = 2.5; c.stroke();
          line(x + 9, y - 11, x + 25, y - 11, color, 3.5);
          if (i) line(x + 17, y - 19, x + 17, y - 3, color, 3.5);
          text(row, x + 52, y, 37, color, "display", 248);
          text(String(counts[i]), x + 370, y, 37, ivory, "mono", 47, "right");
        });
      } else {
        diagram.checks.forEach((square, i) => {
          if (!still && i) c.globalAlpha *= phase(beat, .1, .17);
          text(occupant(reel, square, bn) + " → " + diagram.king, portrait ? right : left,
            (portrait ? 184 - 33 * (diagram.checks.length - 1) : 475) + i * (portrait ? 66 : 74),
            portrait ? 37 : 45, i ? guardInk : checkInk, "mono", portrait ? 383 : 458, portrait ? "right" : "left");
        });
      }
    } else if (question) {
      const side = move.color === "w" ? t("White to move", "সাদার চাল") : t("Black to move", "কালোর চাল");
      const cyan = "#97eff1";
      text(side, left, portrait ? 151 : 272, portrait ? 37 : 42, cyan, "serif", portrait ? 545 : 440);
      text(t("Mate in one", "এক চালে মাত"), left, portrait ? 246 : 381, portrait ? 87 : 101, ivory, "display", portrait ? 545 : 484);
      const x = portrait ? right - 103 : left + 133, y = portrait ? 187 : 580, radius = portrait ? 80 : 104;
      const turn = 2 * Math.PI, start = -Math.PI / 2;
      const elapsed = still ? 1 - remaining / reel.question!.seconds : beat;
      c.save();
      c.translate(x, y);
      for (let i = 0; i < 60; i++) {
        const angle = start + turn * i / 60;
        const a = Math.cos(angle), b = Math.sin(angle);
        const r = radius + (i % 5 ? 12 : 21);
        line(a * (radius + 6), b * (radius + 6), a * r, b * r,
          i / 60 < elapsed ? "#ffffff31" : i % 5 ? "#c9d5d688" : ivory, i % 5 ? 1.5 : 2.8);
      }
      c.strokeStyle = cyan; c.lineWidth = 5;
      c.beginPath(); c.arc(0, 0, radius - 3, start + elapsed * turn, start + turn); c.stroke();
      text(pad(remaining), 0, radius * .32, radius * .94, ivory, "mono", radius * 1.5, "center");
      c.restore();
    } else if (intro) {
      const gap = portrait ? 338 : 562;
      const hero = portrait ? 76 : 109;
      text(name(true), left, portrait ? 204 : 361, hero, ivory, "display", gap);
      text(t("versus", "বনাম"), portrait ? W * .5 : left, portrait ? 198 : 449, portrait ? 45 : 76, lime, "serif", portrait ? 132 : 255, portrait ? "center" : "left");
      text(name(false), portrait ? right : left, portrait ? 204 : 564, hero, ivory, "display", gap, portrait ? "right" : "left");
    } else if (outro) {
      const final = reel.complete ? look.result : undefined;
      text(final?.score || move.san, left, portrait ? 210 : 437, portrait ? 115 : 152, ivory, "display", portrait ? 413 : 519);
      text(final?.title || t("End of line", "লাইনের শেষ"), portrait ? right : left, portrait ? 183 : 548,
        portrait ? 70 : 88, lime, "serif", portrait ? 419 : 517, portrait ? "right" : "left");
      if (final) text(final.description, portrait ? right : left, portrait ? 241 : 615, portrait ? 37 : 34, ivory, "display", portrait ? 424 : 485, portrait ? "right" : "left");
    } else {
      const white = move.color === "w";
      const info = shot.number + (white ? ".  " : "…  ") + name(white);
      text(info, left, portrait ? 142 : 309, portrait ? 32 : 28, "#d7dcca", "mono", portrait ? 445 : 486);
      text(move.san, left, portrait ? 260 : 466, portrait ? 112 : 145, ivory, "display", portrait ? 453 : 481);
      text(shotText(shot, bn), portrait ? right : left, portrait ? 201 : 566, portrait ? 68 : 82, lime, "serif", portrait ? 358 : 486, portrait ? "right" : "left");
      if (grade) {
        const label = qualitySymbols[grade.quality] + "  " + qualityNames[grade.quality][Number(bn)];
        const color = grade.quality === "blunder" ? "#ffa48e" : grade.quality === "brilliant" ? "#79eee5" : ivory;
        c.globalAlpha *= still ? 1 : phase(p, .46, .71);
        text(label, portrait ? right : left, portrait ? 261 : 638, portrait ? 33 : 32, color, "mono", portrait ? 360 : 470, portrait ? "right" : "left");
      }
    }
    c.restore();
    const bottom = H - (portrait ? 43 : 36);
    const label = diagram ? shot.number + (move.color === "b" ? "… " : ". ") + move.san :
      question ? t("MOVE ", "চাল ") + shot.number :
      intro ? pad(reel.shots.length) + "   /   " + t("HALF-MOVES", "অর্ধচাল") :
      outro ? (reel.complete ? t("FINAL POSITION", "শেষ অবস্থান") : t("EXCERPT", "নির্বাচিত অংশ")) :
      shot.move.from + "   →   " + shot.move.to;
    text(label, left, bottom, portrait ? 26 : 22, ivory, "mono", 353);
    const edge = portrait ? 420 : 462;
    const ratio = clamp(time / reel.duration), bar = edge + (right - edge) * ratio;
    line(edge, bottom - 9, right, bottom - 9, "#edf4db66", 2);
    line(edge, bottom - 9, bar, bottom - 9, lime, 3);
    line(bar, bottom - 17, bar, bottom - 1, lime, 3);
  };
  return draw;
}
