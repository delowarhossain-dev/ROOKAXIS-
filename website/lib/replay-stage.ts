import * as T from "three";
import type { Color, PieceSymbol, Square } from "./chess";
import { atelier, roles, scales, type palettes } from "./studio-set";
import { loadPiece, studioContext } from "./sculpture";
import { choreography, ease, mix, phase, point, type FilmFrame, type Pose, type Reel } from "./game-film";

type Actor = { group: T.Group; model: T.Group; shadow: T.Mesh };
const rad = Math.PI / 180;
const axis = (r: number) => r * rad;

// One lazily allocated WebGL context per open screening. The regular board's
// camera, projection for pointer hits, and cached GLB geometry are untouched.
export async function createReplayStage(signal: AbortSignal) {
  const canvas = document.createElement("canvas");
  const models = await Promise.all(Object.entries(roles).map(async ([id, name]) => [id, await loadPiece(name)] as const));
  signal.throwIfAborted();
  const context = studioContext(canvas);
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const templates = Object.fromEntries(models);
  const bounds = new Map(models.map(([id, model]) => [id, new T.Box3().setFromObject(model, true)]));
  const scene = new T.Scene(), lens = new T.PerspectiveCamera(32, 16 / 9, .03, 90);
  const set = atelier();
  const cast = new T.Group();
  scene.add(set.board, cast);
  const pool = new Map<string, Actor[]>(), used = new Map<string, number>();
  const tile = new T.PlaneGeometry(.98, .98);
  const highlights = [0, 1, 2].map(() => {
    const mesh = new T.Mesh(tile, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  });
  function mark(index: number, square: Square, alpha: number, color: number) {
    const { x, z } = point(square), mesh = highlights[index];
    mesh.visible = alpha > 0;
    mesh.position.set(x, .007, z);
    mesh.material.color.setHex(color);
    mesh.material.opacity = alpha;
  }
  function actor(type: PieceSymbol, color: Color) {
    const key = type + color, i = used.get(key) ?? 0;
    used.set(key, i + 1);
    if (!pool.has(key)) pool.set(key, []);
    const groupList = pool.get(key)!;
    if (!groupList[i]) {
      const group = new T.Group(), model = templates[type].clone();
      model.traverse(node => {
        if (node instanceof T.Mesh) node.material = set.finish(node.material.name, color === "w");
      });
      const shadow = set.contact(scales[type]);
      group.add(model, shadow);
      cast.add(group);
      groupList.push({ group, model, shadow });
    }
    const item = groupList[i];
    item.group.visible = true;
    return item;
  }
  function place(piece: Pose) {
    const { x, z, y, tilt, size, type, color } = piece;
    const { group, model, shadow } = actor(type, color);
    group.position.set(x, 0, z);
    const scale = size * scales[type];
    model.position.set(0, y, 0);
    model.scale.setScalar(scale);
    model.rotation.set(0, type === "n" ? (color === "b" ? Math.PI : 0) - .16 : 0, tilt);
    shadow.visible = true;
    shadow.scale.setScalar(scale * 3.43 * (1 + y * .22));
  }
  function view(x: number, y: number, z: number, turn: number, rise: number, radius: number, u: number, v: number) {
    const a = axis(turn), e = axis(rise);
    lens.position.set(x + radius * Math.sin(a) * Math.cos(e), y + radius * Math.sin(e), z + radius * Math.cos(a) * Math.cos(e));
    lens.lookAt(x, y, z);
    const w = canvas.width, h = canvas.height;
    lens.setViewOffset(w, h, (.5 - u) * w, (.5 - v) * h, w, h);
    lens.updateProjectionMatrix();
  }
  function draw(width: number, height: number, reel: Reel, f: FilmFrame, flip: boolean, still: boolean, theme: keyof typeof palettes) {
    if (context.isContextLost()) throw Error("WebGL unavailable");
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    cast.children.forEach(node => { node.visible = false; });
    highlights.forEach(node => { node.visible = false; });
    used.clear();
    const vertical = height > width, { shot, p, outro, intro, beat, index } = f;
    const macro = intro && !still;
    set.theme(theme);
    set.board.visible = !macro;
    if (macro) {
      // Puzzle titles show the defending king, never the solving piece.
      const finish = reel.shots[reel.shots.length - 1].move;
      const type = reel.question ? "k" : finish.promotion ?? finish.piece;
      const { group, model, shadow } = actor(type, reel.question ? (finish.color === "w" ? "b" : "w") : finish.color);
      group.position.set(0, 0, 0);
      shadow.visible = false;
      const box = bounds.get(type)!;
      const h = box.max.y - box.min.y;
      model.scale.setScalar(1);
      model.position.set(0, -box.min.y - h / 2, 0);
      model.rotation.set(0, -.28 + beat * .84, -.11 + .1 * ease(beat));
      view(0, 0, 0, -6 + 17 * beat, 8 - 6 * beat, h * (vertical ? 3.28 : 2.46) * (1.06 - .10 * ease(beat)),
        vertical ? .52 : .704, vertical ? .579 : .49);
    } else {
      for (const pose of choreography(reel, f, still)) place(pose);
      const base = flip ? 180 : 0;
      const close = shot.close && !outro && !still;
      if (f.diagram) {
        const center = point(f.diagram.king);
        const zoom = still ? 0 : phase(beat, .32, .66);
        const angle = still ? 0 : 3.2 * (1 - ease(beat) * 2);
        // Lift into a near-plan view. Keep up to two full files between
        // the checked king and each cropped edge during the push-in.
        view(center.x * zoom * .79, .15, center.z * zoom * .79, base + angle,
          77 + 6 * zoom, (vertical ? 23.9 : 19.2) * (1 - .43 * zoom),
          vertical ? .5 : .678, vertical ? .593 : .503);
      } else if (f.question) {
        const drift = still ? 0 : ease(beat) - .5;
        view(0, .33, 0, base + drift * 4, 74 + drift * 6, (vertical ? 24.25 : 19.3) - drift * .54,
          vertical ? .5 : .678, vertical ? .593 : .501);
      } else if (close) {
        const a = point(shot.move.from), b = point(shot.move.to);
        const check = shot.check && point(shot.check);
        const range = Math.hypot(a.x - b.x, a.z - b.z);
        const track = .24 + .69 * phase(p, .02, .84);
        let x = mix(a.x, b.x, track), z = mix(a.z, b.z, track);
        // Hold a two-piece composition at the end of short checks.
        const pair = check && Math.hypot(check.x - b.x, check.z - b.z) < 4.7;
        if (check && pair) {
          x = mix(x, check.x, .42 * phase(p, .48, .94));
          z = mix(z, check.z, .42 * phase(p, .48, .94));
        }
        const direction = (index % 2 ? -1 : 1);
        const turn = base + direction * (24 - 14 * p);
        const rise = (shot.move.promotion ? 32 : shot.rook ? 48 : 39) + 11 * p;
        const distance = 8.45 + Math.min(4.2, range * .76) * (1 - .68 * p) + (pair ? .8 : 0);
        view(x, .46, z, turn, rise, distance * (vertical ? 1.33 : 1), vertical ? .5 : .662, vertical ? .615 : .53);
      } else {
        const drift = still ? 0 : outro ? ease(beat) * 11 - 6 : 6 * Math.sin((index + p) * .62);
        const rise = still ? 64 : (outro ? 50 + 9 * ease(beat) : 55 + 5 * Math.cos((index + p) * .66));
        const dist = (vertical ? 23.8 : 18.8) + (outro && !still ? .68 * ease(beat) : 0);
        view(0, .39, flip ? -.31 : .31, base + drift, rise, dist, vertical ? .5 : .671, vertical ? .585 : .493);
      }
      if (!intro && !f.question && !f.diagram) {
        const impact = still ? +(f.ply === shot.ply) : phase(p, .32, .68);
        mark(0, shot.move.from, .32 * (1 - .65 * impact), 0xbff54b);
        mark(1, shot.move.to, .37 + .36 * impact, 0xbff54b);
        if (shot.check) mark(2, shot.check, .7 * impact, 0xff7052);
      }
    }
    renderer.render(scene, lens);
    return canvas;
  }
  const dispose = () => {
    highlights.forEach(m => m.material.dispose());
    tile.dispose();
    set.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.width = canvas.height = 1;
  };
  function project(x: number, z: number) {
    const p = new T.Vector3(x, .01, z).project(lens);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }
  return { draw, dispose, project };
}
