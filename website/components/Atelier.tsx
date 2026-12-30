"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Rotate3D } from "lucide-react";
import { withBasePath } from "@/lib/config";
import type { AtelierPiece, createAtelier } from "@/lib/atelier";
import { usePreferences } from "./Preferences";

type Viewer = Awaited<ReturnType<typeof createAtelier>>;
type IdleWindow = Window & { requestIdleCallback?: (fn: () => void, options: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };

export default function Atelier({ piece, label, paused, onFallback }: { piece: AtelierPiece; label: string; paused: boolean; onFallback: () => void }) {
  const { t, cue } = usePreferences();
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const running = useRef(0);
  const state = useRef({ live: true, visible: false, paused, reduced, failed: false, piece, turn: 0, target: 0, x: 0, y: 0, tx: 0, ty: 0, sweep: 1, intro: 0, pointer: -1, origin: 0, originY: 0, from: 0 });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState(true);
  const animate = useRef<() => void>(() => {});
  const load = useRef<() => Promise<void>>(async () => {});
  state.current.paused = paused;
  state.current.reduced = reduced;

  useEffect(() => {
    const s = state.current;
    s.live = true;
    let alive = true;
    let loading = false;
    const controller = new AbortController();
    let last = 0, idle = 0, timer = 0;
    const win = window as IdleWindow;
    const canRender = () => s.live && s.visible && !s.paused && !s.failed && document.visibilityState !== "hidden";
    function draw(now: number) {
      running.current = 0;
      if (!canRender() || !viewer.current) { last = 0; return; }
      const delta = last ? Math.min(2, (now - last) / 16.667) : 1;
      last = now;
      const ease = s.reduced ? 1 : 1 - Math.pow(.8, delta);
      s.turn += (s.target - s.turn) * ease;
      s.x += (s.tx - s.x) * ease;
      s.y += (s.ty - s.y) * ease;
      s.sweep = s.intro && !s.reduced ? Math.min(1, (now - s.intro) / 700) : 1;
      viewer.current.render({ turn: s.turn, x: s.x, y: s.y, sweep: s.sweep });
      if (Math.abs(s.target - s.turn) > .001 || Math.abs(s.tx - s.x) > .001 || Math.abs(s.ty - s.y) > .001 || s.sweep < 1) running.current = requestAnimationFrame(draw);
      else last = 0;
    }
    function kick() {
      if (!running.current && canRender()) running.current = requestAnimationFrame(draw);
    }
    animate.current = kick;
    load.current = async () => {
      if (viewer.current || loading || s.failed || !alive) return;
      loading = true;
      try {
        const { createAtelier } = await import("@/lib/atelier");
        if (!alive || !canvas.current) return;
        const created = await createAtelier(canvas.current, s.piece, () => alive && canRender(), controller.signal);
        if (!alive) { created.dispose(); return; }
        viewer.current = created;
        await created.setPiece(s.piece);
        s.intro = performance.now();
        setReady(true);
        setManual(false);
        kick();
      } catch {
        if (alive) { s.failed = true; setFailed(true); }
      } finally { loading = false; }
    };
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const needsGesture = matchMedia("(pointer: coarse)").matches || !!connection?.saveData;
    setManual(needsGesture);
    function scheduleLoad() {
      if (win.requestIdleCallback) idle = win.requestIdleCallback(() => { if (canRender()) void load.current(); }, { timeout: 1800 });
      else timer = window.setTimeout(() => { if (canRender()) void load.current(); }, 400);
    }
    const observer = new IntersectionObserver(([entry]) => {
      s.visible = entry.isIntersecting;
      if (!s.visible) { cancelAnimationFrame(running.current); running.current = 0; }
      else { if (!needsGesture && !viewer.current) scheduleLoad(); kick(); }
    }, { threshold: .01 });
    observer.observe(root.current!);
    const visibility = () => {
      if (document.visibilityState === "hidden") { cancelAnimationFrame(running.current); running.current = 0; }
      else kick();
    };
    const lost = (event: Event) => {
      event.preventDefault(); s.failed = true; setFailed(true); setReady(false);
      cancelAnimationFrame(running.current); running.current = 0;
      viewer.current?.dispose(); viewer.current = null;
    };
    const node = canvas.current!;
    node.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive = false;
      s.live = false;
      controller.abort();
      cancelAnimationFrame(running.current);
      running.current = 0;
      clearTimeout(timer);
      if (idle) win.cancelIdleCallback?.(idle);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      node.removeEventListener("webglcontextlost", lost);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  useEffect(() => {
    const s = state.current;
    s.piece = piece;
    s.turn = s.target = 0;
    if (viewer.current) void viewer.current.setPiece(piece).then(() => animate.current()).catch(() => { s.failed = true; setFailed(true); setReady(false); });
  }, [piece]);
  useEffect(() => {
    if (reduced) state.current.tx = state.current.ty = 0;
    if (paused) { cancelAnimationFrame(running.current); running.current = 0; }
    else animate.current();
  }, [paused, reduced]);

  const activate = useCallback(() => {
    if (state.current.failed) { onFallback(); return; }
    void load.current();
  }, [onFallback]);
  return <div ref={root} className={"atelier" + (ready && !failed ? " is-ready" : "") + (failed ? " is-flat" : "")}>
    <div className="atelier-image">
      <img src={withBasePath("/studio/atelier-" + piece + ".webp")} alt="" width="1120" height="1120" fetchPriority="high" draggable={false}/>
      <canvas ref={canvas} aria-hidden="true"/>
    </div>
    <div className="atelier-grip" role="button" tabIndex={0}
      aria-label={failed ? t("Next piece", "পরের ঘুঁটি") : t("Rotate the " + label + ". Drag or use the arrow keys.", "ঘুঁটি ঘোরাতে টানুন বা তীর চিহ্নের কী চাপুন।")}
      onFocus={() => { if (!manual && !state.current.failed) activate(); }}
      onClick={event => {
        // Assistive technology can activate a button without pointer events.
        if (event.detail !== 0) return;
        activate();
        if (!state.current.failed) { state.current.target += Math.PI / 4; cue("switch"); animate.current(); }
      }}
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return;
        if (event.pointerType === "mouse") activate();
        const s = state.current;
        s.pointer = event.pointerId; s.origin = event.clientX; s.originY = event.clientY; s.from = s.turn;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const s = state.current;
        if (event.pointerId === s.pointer) {
          const dx = event.clientX - s.origin;
          if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(event.clientY - s.originY) * 1.25) activate();
          s.target = s.from + dx * Math.PI * 2 / Math.max(200, event.currentTarget.clientWidth);
        }
        else if (event.pointerType === "mouse" && !s.reduced) {
          const rect = event.currentTarget.getBoundingClientRect();
          s.tx = ((event.clientX - rect.left) / rect.width - .5) * 2;
          s.ty = ((event.clientY - rect.top) / rect.height - .5) * 2;
          const radius = Math.hypot(s.tx, s.ty);
          if (radius > 1) { s.tx /= radius; s.ty /= radius; }
        } else return;
        animate.current();
      }}
      onPointerUp={event => {
        const s = state.current;
        if (s.pointer !== event.pointerId) return;
        if (Math.abs(event.clientX - s.origin) < 5 && Math.abs(event.clientY - s.originY) < 5) {
          if (event.pointerType !== "mouse") activate();
          if (!s.failed) { s.target += Math.PI / 4; cue("switch"); }
        }
        s.pointer = -1;
        animate.current();
      }}
      onPointerCancel={() => { state.current.pointer = -1; }}
      onLostPointerCapture={() => { state.current.pointer = -1; }}
      onPointerLeave={() => { if (!state.current.reduced) { state.current.tx = state.current.ty = 0; animate.current(); } }}
      onKeyDown={event => {
        if (!["Enter", " ", "ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        activate();
        const s = state.current;
        s.target = event.key === "Home" ? 0 : s.target + (event.key === "ArrowLeft" ? -Math.PI / 6 : Math.PI / 6);
        animate.current();
      }}>
      <span className="atelier-hint label"><Rotate3D size={16}/>{failed ? t("Still life · next piece", "স্থির দৃশ্য · পরের ঘুঁটি") : manual && !ready ? t("Explore in 3D", "ঘুঁটি ঘোরান") : t("Drag to explore", "টেনে ঘুরিয়ে দেখুন")}</span>
    </div>
    <span className="atelier-coordinate atelier-coordinate-a mono" aria-hidden="true">a — h</span>
    <span className="atelier-coordinate atelier-coordinate-b mono" aria-hidden="true">01 / 08</span>
  </div>;
}
