"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { DownloadButton } from "./Controls";
import styles from "./Hero.module.css";

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Subtle Noir Topographic 8x8 Chess Lattice + Precision Lime Isoline Field
const FRAG_SRC = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res.xy;
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 p = (uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;

  float dist = length(p - m);
  float ripple = sin(dist * 18.0 - u_time * 1.35) * exp(-dist * 2.8);

  // 8x8 subtle architectural board coordinates
  vec2 gridUv = p * 5.5 + vec2(u_time * 0.03, -u_time * 0.02);
  vec2 cell = fract(gridUv);
  float boardLine = smoothstep(0.03, 0.0, min(cell.x, cell.y));

  // Topographic elevation isolines
  float n = noise(p * 3.1 + u_time * 0.08) * 0.65 + noise(p * 6.4 - u_time * 0.05) * 0.35 + ripple * 0.22;
  float iso = abs(fract(n * 9.0) - 0.5);
  float contour = smoothstep(0.045, 0.008, iso);

  vec3 base = vec3(0.039, 0.055, 0.078);
  vec3 slate = vec3(0.095, 0.132, 0.175);
  vec3 lime = vec3(0.718, 0.890, 0.416);

  float vignette = smoothstep(1.25, 0.15, length(p));
  float focusGlow = exp(-dist * 3.2);

  vec3 col = mix(base, slate, n * 0.42 * vignette);
  col += vec3(0.35, 0.41, 0.45) * boardLine * 0.08 * vignette;
  col = mix(col, lime, contour * (0.055 + 0.18 * focusGlow) * vignette);

  gl_FragColor = vec4(col, 1.0);
}
`;

interface TriFace {
  a: [number, number, number];
  b: [number, number, number];
  c: [number, number, number];
  mat: "base" | "body" | "lime";
}

function buildKnightMesh(): TriFace[] {
  const faces: TriFace[] = [];
  const addTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    mat: TriFace["mat"]
  ) => faces.push({ a, b, c, mat });
  const addQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    mat: TriFace["mat"]
  ) => {
    addTri(a, b, c, mat);
    addTri(a, c, d, mat);
  };

  const segs = 18;
  const addCyl = (y0: number, y1: number, r0: number, r1: number) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      addQuad(
        [Math.cos(a0) * r0, y0, Math.sin(a0) * r0],
        [Math.cos(a1) * r0, y0, Math.sin(a1) * r0],
        [Math.cos(a1) * r1, y1, Math.sin(a1) * r1],
        [Math.cos(a0) * r1, y1, Math.sin(a0) * r1],
        "base"
      );
    }
  };
  addCyl(-1.32, -1.1, 1.02, 0.96);
  addCyl(-1.1, -0.92, 0.88, 0.82);

  const spine: [number, number, number][] = [
    [-0.68, -0.92, 0.46],
    [-0.86, -0.22, 0.4],
    [-0.58, 0.52, 0.34],
    [-0.08, 1.25, 0.2],
    [0.28, 0.94, 0.26],
    [0.98, 0.34, 0.2],
    [0.86, 0.02, 0.18],
    [0.34, 0.14, 0.26],
    [0.66, -0.62, 0.42],
    [0.58, -0.92, 0.46]
  ];
  const ridge: [number, number, number][] = [
    [-0.2, -0.92, 0.52],
    [-0.35, -0.18, 0.48],
    [-0.12, 0.48, 0.42],
    [0.08, 0.86, 0.3],
    [0.52, 0.34, 0.26],
    [0.2, -0.45, 0.48]
  ];

  for (const side of [1, -1]) {
    const s = (i: number): [number, number, number] => [spine[i][0], spine[i][1], spine[i][2] * side];
    const r = (i: number): [number, number, number] => [ridge[i][0], ridge[i][1], ridge[i][2] * side];
    addTri(s(0), s(1), r(1), "body");
    addTri(s(0), r(1), r(0), "body");
    addTri(r(0), r(1), r(5), "body");
    addTri(r(0), r(5), s(9), "body");
    addTri(r(5), s(8), s(9), "body");
    addTri(r(1), r(2), r(5), "body");
    addTri(r(2), s(7), r(5), "body");
    addTri(r(5), s(7), s(8), "body");
    addTri(s(1), s(2), r(2), "body");
    addTri(s(1), r(2), r(1), "body");
    addTri(s(2), s(3), r(3), "body");
    addTri(s(2), r(3), r(2), "body");
    addTri(s(3), s(4), r(3), "body");
    addTri(s(4), s(5), r(4), "body");
    addTri(s(4), r(4), r(3), "body");
    addTri(r(3), r(4), r(2), "body");
    addTri(r(2), r(4), s(7), "body");
    addTri(r(4), s(5), s(6), "body");
    addTri(r(4), s(6), s(7), "body");

    addTri([-0.72, -0.18, 0.45 * side], [-0.46, 0.42, 0.4 * side], [-0.54, -0.16, 0.49 * side], "lime");
    addTri([-0.72, -0.18, 0.45 * side], [-0.54, -0.16, 0.49 * side], [-0.26, -0.78, 0.51 * side], "lime");
  }
  return faces;
}

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const knightCanvasRef = useRef<HTMLCanvasElement>(null);
  const [tiltText, setTiltText] = useState("-20.1° / +04.6°");

  // Kinetic entrance reveal synced with Preloader
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const run = () => {
      gsap.fromTo(
        el.querySelectorAll("[data-hero-reveal]"),
        { yPercent: 108, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 1.0, stagger: 0.08, ease: "expo.out" }
      );
    };

    if (document.documentElement.dataset.ready === "1") {
      run();
    } else {
      window.addEventListener("rx:ready", run, { once: true });
      return () => window.removeEventListener("rx:ready", run);
    }
  }, []);

  // Dual Canvas Loop: Raw WebGL Topographic Shader + 3D Halftone Faceted Sculpted Knight
  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const kCanvas = knightCanvasRef.current;
    const host = sectionRef.current;
    if (!glCanvas || !kCanvas || !host) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: 0.65, y: 0.48 };
    let targetY = -0.35;
    let targetX = 0.08;
    let rotY = -0.35;
    let rotX = 0.08;
    let velY = 0;
    let velX = 0;

    // Initialize WebGL Shader
    const gl = glCanvas.getContext("webgl", { antialias: false, alpha: false });
    let prog: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;

    if (gl) {
      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          const aPos = gl.getAttribLocation(prog, "a_pos");
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
          uRes = gl.getUniformLocation(prog, "u_res");
          uTime = gl.getUniformLocation(prog, "u_time");
          uMouse = gl.getUniformLocation(prog, "u_mouse");
        }
      }
    }

    const ctx = kCanvas.getContext("2d");
    const mesh = buildKnightMesh();
    let cw = 1;
    let ch = 1;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      cw = Math.max(1, rect.width);
      ch = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

      glCanvas.width = Math.floor(cw * dpr);
      glCanvas.height = Math.floor(ch * dpr);
      if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);

      kCanvas.width = Math.floor(cw * dpr);
      kCanvas.height = Math.floor(ch * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      mouse.x = Math.max(0, Math.min(1, nx));
      mouse.y = 1 - Math.max(0, Math.min(1, ny));
      targetY = -0.35 + (nx - 0.5) * 1.15;
      targetX = 0.08 + (ny - 0.5) * 0.42;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(host);

    const proj = (
      p: [number, number, number],
      cy: number,
      sy: number,
      cx: number,
      sx: number,
      sc: number,
      ox: number,
      oy: number
    ) => {
      const x1 = p[0] * cy - p[2] * sy;
      const z1 = p[0] * sy + p[2] * cy;
      const y2 = p[1] * cx - z1 * sx;
      const z2 = p[1] * sx + z1 * cx;
      const persp = 4.2 / (4.2 - z2);
      return { x: ox + x1 * sc * persp, y: oy - y2 * sc * persp, z: z2 };
    };

    let raf = 0;
    let frameCount = 0;

    const drawFrame = (t: number) => {
      if (visible && !document.hidden) {
        if (gl && prog) {
          gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
          gl.uniform1f(uTime, t * 0.001);
          gl.uniform2f(uMouse, mouse.x, mouse.y);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        if (ctx) {
          const idleY = reduced ? 0 : Math.sin(t * 0.00065) * 0.14;
          velY = (velY + (targetY + idleY - rotY) * 0.058) * 0.82;
          velX = (velX + (targetX - rotX) * 0.058) * 0.82;
          rotY += velY;
          rotX += velX;

          if (frameCount++ % 6 === 0) {
            const dy = ((rotY * 180) / Math.PI).toFixed(1);
            const dx = ((rotX * 180) / Math.PI).toFixed(1);
            setTiltText(`${Number(dy) >= 0 ? "+" : ""}${dy}° / ${Number(dx) >= 0 ? "+" : ""}${dx}°`);
          }

          ctx.clearRect(0, 0, cw, ch);
          const ox = cw > 960 ? cw * 0.72 : cw * 0.5;
          const oy = ch * 0.49;
          const sc = Math.min(cw, ch) * 0.27;
          const cy = Math.cos(rotY);
          const sy = Math.sin(rotY);
          const cx = Math.cos(rotX);
          const sx = Math.sin(rotX);

          const tris = mesh
            .map((f) => {
              const pa = proj(f.a, cy, sy, cx, sx, sc, ox, oy);
              const pb = proj(f.b, cy, sy, cx, sx, sc, ox, oy);
              const pc = proj(f.c, cy, sy, cx, sx, sc, ox, oy);
              const ux = pb.x - pa.x;
              const uy = pb.y - pa.y;
              const uz = pb.z - pa.z;
              const vx = pc.x - pa.x;
              const vy = pc.y - pa.y;
              const vz = pc.z - pa.z;
              const nx = uy * vz - uz * vy;
              const ny = uz * vx - ux * vz;
              const nz = ux * vy - uy * vx;
              const len = Math.hypot(nx, ny, nz) || 1;
              const light = Math.abs((nx / len) * 0.46 - (ny / len) * 0.64 + (nz / len) * 0.61);
              return { pa, pb, pc, z: (pa.z + pb.z + pc.z) / 3, light, mat: f.mat };
            })
            .sort((a, b) => a.z - b.z);

          const step = cw < 640 ? 10 : 8;
          for (let i = 0; i < tris.length; i++) {
            const { pa, pb, pc, light, mat } = tris[i];
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.lineTo(pc.x, pc.y);
            ctx.closePath();

            if (mat === "lime") {
              ctx.fillStyle = "rgba(183, 227, 106, 0.25)";
              ctx.fill();
              ctx.strokeStyle = "rgba(183, 227, 106, 0.85)";
              ctx.lineWidth = 1;
              ctx.stroke();
            } else {
              const s = Math.round(15 + light * 22);
              ctx.fillStyle = `rgb(${s}, ${s + 7}, ${s + 14})`;
              ctx.fill();
              ctx.strokeStyle = "rgba(135, 148, 155, 0.14)";
              ctx.lineWidth = 0.6;
              ctx.stroke();
            }

            const minX = Math.floor(Math.min(pa.x, pb.x, pc.x) / step) * step;
            const maxX = Math.ceil(Math.max(pa.x, pb.x, pc.x) / step) * step;
            const minY = Math.floor(Math.min(pa.y, pb.y, pc.y) / step) * step;
            const maxY = Math.ceil(Math.max(pa.y, pb.y, pc.y) / step) * step;
            const denom = (pb.y - pc.y) * (pa.x - pc.x) + (pc.x - pb.x) * (pa.y - pc.y);
            if (Math.abs(denom) < 0.001) continue;

            ctx.fillStyle =
              mat === "lime"
                ? "#B7E36A"
                : light > 0.56
                ? "rgba(244, 246, 243, 0.68)"
                : "rgba(135, 148, 155, 0.34)";
            const rad = mat === "lime" ? 2.0 : Math.max(0.7, light * 2.25);

            for (let y = minY; y <= maxY; y += step) {
              for (let x = minX; x <= maxX; x += step) {
                const w1 = ((pb.y - pc.y) * (x - pc.x) + (pc.x - pb.x) * (y - pc.y)) / denom;
                const w2 = ((pc.y - pa.y) * (x - pc.x) + (pa.x - pc.x) * (y - pc.y)) / denom;
                if (w1 >= 0 && w2 >= 0 && 1 - w1 - w2 >= 0) {
                  ctx.beginPath();
                  ctx.arc(x, y, rad, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            }
          }
        }
      }

      if (!reduced) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(0);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <section id="hero" ref={sectionRef} className={styles.hero}>
      {/* Background WebGL Topographic Shader + 3D Halftone Faceted Sculpted Knight */}
      <canvas ref={glCanvasRef} className={styles.glCanvas} aria-hidden="true" />
      <canvas
        ref={knightCanvasRef}
        className={styles.knightCanvas}
        aria-label="Interactive 3D faceted chess knight sculpture"
      />

      {/* Top Swiss Telemetry Bar */}
      <div className={styles.topStrip}>
        <div className={`${styles.topStripGrid} mono tnum`}>
          <div className={styles.topCell}>
            <span className={styles.pulseWrap} aria-hidden="true">
              <span className={styles.pulsePing} />
              <span className={styles.pulseCore} />
            </span>
            <span>CHROME MANIFEST V3 · CHESS.COM &amp; LICHESS.ORG</span>
          </div>
          <div className={styles.topCellBetween}>
            <span className={styles.muted}>WAVE-1 WEBGPU / C-WASM</span>
            <span className={styles.limeText}>&lt;0.15 MS KERNEL · 5.6 MS MCTS</span>
          </div>
          <div className={styles.topCellBetween}>
            <span className={styles.muted}>RUNTIME TARGET</span>
            <span>CHROME 114+ · BRAVE · EDGE</span>
          </div>
        </div>
      </div>

      {/* Center Monumental Neiden / Boxwood Stage */}
      <div className={`container ${styles.stage}`}>
        <div className={styles.mask}>
          <div data-hero-reveal className={styles.taglineRow}>
            <span className="micro" style={{ color: "var(--color-accent)" }}>
              THINK. ANALYZE. IMPROVE.
            </span>
            <span className="micro">·</span>
            <span className="bn" style={{ fontSize: 13, color: "var(--color-text-muted)" }}>
              পরবর্তী প্রজন্মের অন-ডিভাইস চেস ইঞ্জিন স্যুট
            </span>
          </div>
        </div>

        <h1 className={styles.monumental}>
          <span className={styles.mask}>
            <span data-hero-reveal className={styles.wordLine}>
              ROOK
              <span className={styles.letterA}>
                A
                <svg className={styles.apexTri} viewBox="0 0 20 14" fill="none" aria-hidden="true">
                  <polygon points="10,0 20,14 0,14" fill="#B7E36A" />
                </svg>
              </span>
              XIS
              <span className={styles.regMark}>®</span>
            </span>
          </span>
        </h1>

        <div className={styles.lowerGrid}>
          <div className={styles.copyCol}>
            <p className={styles.heroCopy}>
              On-device <strong>WebGPU + C/WASM</strong> chess intelligence extension uniting{" "}
              <strong>Stockfish 19 NNUE</strong>, <strong>Leela Chess Zero v0.34</strong>,{" "}
              <strong>Maia Human Policy</strong>, Crazy Tal <span className="mono" style={{ color: "var(--color-accent)" }}>!!</span>{" "}
              sacrifice &amp; 2-ply trap hunting, <span className="mono">&lt;1ms</span> Ponder Reflex, 7-piece Syzygy
              tablebases, Opening Book Passport, and a Bilingual <span className="bn">বাংলা</span>/EN AI Coach.
            </p>

            <div className={styles.ctaRow}>
              <DownloadButton size="lg" />
              <a href="#sandbox" className="btn btn-lg" data-cursor>
                <span>Try Live HUD Sandbox</span>
                <span aria-hidden="true">&darr;</span>
              </a>
            </div>

            <div className={`${styles.microFoot} mono tnum`}>
              44.95 MB VERIFIED MV3 BUNDLE · 100% ON-DEVICE · ZERO CLOUD TELEMETRY · LOCAL NVIDIA MX350 HUB READY
            </div>
          </div>

          <div className={styles.specimenCol}>
            <div className={`${styles.specimenCard} mono tnum`}>
              <div className={styles.knightShowcase}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/knight-emblem-transparent.png"
                  alt="ROOKAXIS Sculpted Chess Knight Emblem"
                  width={132}
                  height={132}
                  className={styles.heroKnightEmblem}
                />
              </div>
              <div className={styles.specimenHeader}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/logo-horizontal-dark.png"
                  alt="ROOKAXIS Official Lockup"
                  width={136}
                  height={34}
                  className={styles.lockupImg}
                />
                <span className={styles.limeBadge}>v4.3 GM</span>
              </div>
              <div className={styles.specimenRow}>
                <span className={styles.muted}>SCULPTURE GIMBAL</span>
                <span className={styles.limeText}>{tiltText}</span>
              </div>
              <div className={styles.specimenRow}>
                <span className={styles.muted}>GAUNTLET VERIFIED</span>
                <span>12/12 SUITES · 0 CPL</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 4-Column CROX Telemetry Bar with Dotted Leaders */}
      <div className={styles.bottomStrip}>
        <div className={`${styles.bottomGrid} mono tnum`}>
          <div className={styles.telemetryCell}>
            <span className={styles.muted}>CM-CORE.WASM</span>
            <span className="dotted-leader" />
            <strong>4.62 KB (&lt;0.15ms)</strong>
          </div>
          <div className={styles.telemetryCell}>
            <span className={styles.muted}>PONDER CACHE HIT</span>
            <span className="dotted-leader" />
            <strong className={styles.limeText}>&lt;1.0 MS</strong>
          </div>
          <div className={styles.telemetryCell}>
            <span className={styles.muted}>TRI-AI ENGINES</span>
            <span className="dotted-leader" />
            <strong>SF19 + LC0 + MAIA</strong>
          </div>
          <div className={styles.telemetryCell}>
            <span className={styles.muted}>ENDGAME &amp; RL</span>
            <span className="dotted-leader" />
            <strong>7-PC SYZYGY + TD(λ)</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
