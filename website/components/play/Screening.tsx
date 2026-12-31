"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight, FlipHorizontal2, Focus, Pause, Play, Puzzle, RectangleHorizontal, RectangleVertical,
  RotateCcw, Scissors, StepBack, StepForward, Timer, Volume2, VolumeX
} from "lucide-react";
import type { Move } from "@/lib/chess";
import type { RecordGame } from "@/lib/match";
import type { MoveGrade } from "@/lib/review";
import { enableSound, soundContext } from "@/lib/audio";
import { liveFoley } from "@/lib/film-foley";
import { compositor, describeDiagram, filmFonts, shotText, type Look } from "@/lib/film-art";
import {
  checkHold, diagramSeconds, diagramTurn, direct, exitHold, frameAt, notationFor, retimeFilm,
  soundTrack, withExplanation, withQuestion, type Shot
} from "@/lib/game-film";
import { findFinish } from "@/lib/finish";
import type { createReplayStage } from "@/lib/replay-stage";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { useResult } from "./controls";
import FilmDownload from "./FilmDownload";
import FinishStudy from "./FinishStudy";

type Studio = Awaited<ReturnType<typeof createReplayStage>>;
type Props = {
  record: RecordGame;
  history: Move[];
  grades?: MoveGrade[];
  at: number;
  flip: boolean;
  startWithFinish?: boolean;
  onStudy: (ply: number) => void;
};
type Camera = "cinema" | "fixed" | "classic";
const stamp = (seconds: number) => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
const after = (shot: Shot) => shot.start + shot.span * .88;
// Scaling the fixed-duration inserts can leave a rounding difference of a
// few ulps at the last frame. It still needs to behave as a finished film.
const atEnd = (position: number, reel: { duration: number }) => position >= reel.duration - 1e-8;

function useStage(needed: boolean) {
  const [stage, setStage] = useState<Studio | "loading" | "flat">("loading");
  useEffect(() => {
    if (!needed) return;
    const ctrl = new AbortController();
    let active: Studio | undefined;
    const timeout = window.setTimeout(() => {
      ctrl.abort();
      active?.dispose();
      active = undefined;
      setStage("flat");
    }, 10000);
    const model = import("@/lib/replay-stage").then(({ createReplayStage }) => createReplayStage(ctrl.signal))
      .then(value => {
        if (ctrl.signal.aborted) value.dispose();
        else active = value;
      }).catch(() => undefined);
    void Promise.allSettled([filmFonts(), model]).then(() => {
      clearTimeout(timeout);
      if (!ctrl.signal.aborted) setStage(active ?? "flat");
    });
    return () => { clearTimeout(timeout); ctrl.abort(); active?.dispose(); };
  }, [needed]);
  return { stage, fallback: () => setStage("flat") };
}

export default function Screening({record, history, grades, at, flip, startWithFinish, onStudy}: Props) {
  const { t, bn, sound, toggleSound } = usePreferences();
  const { style: { theme } } = useDesk();
  const describe = useResult();
  const [portrait, orient] = useState(() => window.matchMedia("(max-width: 620px) and (orientation: portrait)").matches);
  const [camera, choose] = useState<Camera>(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "fixed" : "cinema");
  const [reverse, rotate] = useState(flip);
  const [names, showNames] = useState(false);
  const [speed, changeSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [playing, play] = useState(false);
  const [failed, fail] = useState(false);
  const [time, display] = useState(0);
  const [range, trim] = useState([0, history.length]);
  const [from, to] = range;
  const finish = useMemo(() => findFinish(history.at(-1), record.ended), [history, record.ended]);
  const [solving, solve] = useState(!!startWithFinish && !!finish);
  const [needsStage, loadStage] = useState(!solving);
  const [thinkTime, setThinkTime] = useState<0 | 5 | 10>(0);
  const [explain, setExplain] = useState(false);
  const finishButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const position = useRef(0);
  const { stage, fallback } = useStage(needsStage);
  const studio = typeof stage === "object" && camera !== "classic" ? stage : undefined;
  const loading = stage === "loading" && camera !== "classic";
  const blocked = busy || loading || failed;
  const full = useMemo(() => direct(history, grades), [history, grades]);
  const plain = useMemo(() => !from && to === history.length ? full : direct(history, grades, from, to),
    [history, grades, full, from, to]);
  const reel = useMemo(() => {
    if (!finish || !plain.complete) return plain;
    const clip = thinkTime ? withQuestion(plain, thinkTime, speed) : plain;
    return explain ? withExplanation(clip, speed) : clip;
  }, [finish, plain, thinkTime, speed, explain]);
  const effects = useMemo(() => soundTrack(reel, reverse), [reel, reverse]);
  const options = useMemo(() => full.shots.map(shot =>
    <option key={shot.ply} value={shot.ply}>{notationFor(shot)}</option>), [full]);
  const result = record.ended ? describe(record.ended) : undefined;
  const look = useMemo<Look>(() => ({
    white: record.white, black: record.black, bn, names, theme, flip: reverse,
    still: camera === "fixed", result
  }), [record.white, record.black, bn, names, theme, reverse, camera, result?.score, result?.title, result?.description]);
  const frame = frameAt(reel, time);
  const subtitle = frame.intro ? t("Opening titles", "সূচনা") :
      frame.question ? t("Mate in one", "এক চালে মাত") + " · " + frame.remaining + t("s", " সেকেন্ড") :
      frame.diagram ? frame.beat < diagramTurn ?
        (frame.diagram.checks.length > 1 ? t("Double check", "জোড়া চেক") : t("Check", "চেক")) +
          " · " + frame.diagram.checks.join(" + ") + " → " + frame.diagram.king :
        t("No escape", "পথ বন্ধ") + " · " + frame.diagram.king :
      frame.outro ? (result && reel.complete ? result.score + " · " + result.title : t("End of line", "লাইনের শেষ")) :
      notationFor(frame.shot) + " · " + shotText(frame.shot, bn);
  const detail = describeDiagram(reel, frame, bn);
  const stopped = atEnd(time, reel);
  const label = playing ? t("Pause film", "ভিডিও থামান") : stopped ? t("Replay film", "আবার দেখুন") : t("Play film", "ভিডিও চালান");

  function pause() {
    play(false);
    display(position.current);
  }
  function toggle() {
    if (blocked) return;
    if (playing) { pause(); return; }
    if (sound) void enableSound();
    if (atEnd(position.current, reel)) display(position.current = 0);
    play(true);
  }
  function jump(seconds: number) {
    play(false);
    display(position.current = seconds);
  }
  function step(forward: boolean) {
    const f = frameAt(reel, position.current);
    // Stop on the two resolved diagrams, never in the middle of a trace.
    if (reel.diagram) {
      const check = reel.end + checkHold * reel.diagram.span;
      const exits = reel.end + exitHold * reel.diagram.span;
      if (f.diagram) {
        if (forward) return jump(f.beat < diagramTurn ? exits : reel.duration);
        return jump(f.beat < diagramTurn ? after(f.shot) : check);
      }
      if (f.outro && !forward) return jump(exits);
      if (forward && f.ply === history.length) return jump(check);
    }
    if (f.outro && !forward) return jump(after(f.shot));
    const i = f.intro ? (forward ? 0 : -1) : f.index + (forward ? Number(f.ply === f.shot.ply) : -1);
    const cue = reel.question;
    if (cue && (forward ? i === reel.shots.length - 1 && position.current < cue.start :
      !f.question && !f.intro && f.index === reel.shots.length - 1)) return jump(cue.start);
    jump(i < 0 ? 0 : i >= reel.shots.length ? reel.duration : after(reel.shots[i]));
  }
  function cut(a: number, b: number) {
    jump(0);
    if (b < history.length) { setThinkTime(0); setExplain(false); }
    trim([a, b]);
  }
  function retime(next: number) {
    display(position.current = retimeFilm(reel, position.current, speed, next));
    changeSpeed(next);
  }
  function returnToFilm(clip = false) {
    if (clip) {
      cut(history.length - 1, history.length);
      setThinkTime(thinkTime || 5);
      rotate(finish?.played.color === "b");
    }
    loadStage(true);
    solve(false);
    requestAnimationFrame(() => {
      canvas.current?.closest("dialog")?.scrollTo(0, 0);
      const target = clip && !playButton.current?.disabled ? playButton.current : finishButton.current;
      target?.focus({ preventScroll: true });
    });
  }
  function study() {
    onStudy(frameAt(reel, position.current).ply);
  }

  // Use absolute time for both preview and export. Repaints of a paused
  // preview only happen when a control changes. Hide/switch tabs to pause.
  useEffect(() => {
    if (!canvas.current || blocked || solving) return;
    let id = 0, origin: number | undefined, last = -Infinity, shown = -Infinity;
    const base = position.current;
    const engine = sound && playing && soundContext();
    const foley = engine ? liveFoley(engine) : undefined;
    let cursor = effects.findIndex(item => item.time > base);
    let paint: ReturnType<typeof compositor>;
    function draw(seconds: number) {
      try {
        paint ??= compositor(canvas.current!, studio, fallback);
        paint(reel, seconds, look);
        return true;
      } catch {
        play(false);
        fail(true);
        return false;
      }
    }
    function tick(now: number) {
      origin ??= now;
      if (now - last < 31) { id = requestAnimationFrame(tick); return; }
      last = now;
      const seconds = Math.min(reel.duration, base + (now - origin) * speed / 1000);
      if (!draw(seconds)) return;
      position.current = seconds;
      while (cursor >= 0 && cursor < effects.length && effects[cursor].time <= seconds) {
        if (seconds - effects[cursor].time < .28 * speed) foley?.play(effects[cursor]);
        cursor++;
      }
      if (seconds === reel.duration) { pause(); return; }
      if (now - shown > 70) { shown = now; display(seconds); }
      id = requestAnimationFrame(tick);
    }
    if (playing) id = requestAnimationFrame(tick);
    else draw(position.current);
    const hidden = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", hidden);
      foley?.stop();
    };
  }, [studio, look, portrait, reel, speed, effects, playing, sound, blocked, solving, playing ? null : time]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (solving) {
        // Leave promotion to its own dialog. Escape on the puzzle returns to
        // the paused cut instead of closing the entire editor and losing it.
        if (e.key === "Escape" && !e.defaultPrevented && !e.repeat &&
            (e.target as HTMLElement)?.closest("dialog") === canvas.current?.closest("dialog")) {
          e.preventDefault();
          returnToFilm();
        }
        return;
      }
      if (blocked || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
          (e.target as HTMLElement)?.closest("select,input,textarea,[contenteditable=true]")) return;
      switch (e.key) {
        case "ArrowLeft": step(false); break;
        case "ArrowRight": step(true); break;
        case "Home": jump(0); break;
        case "End": jump(reel.duration); break;
        case "k": case "K": toggle(); break;
        default: return;
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return <div className={"screening" + (solving ? " solving" : portrait ? " portrait" : "")} data-stage={loading ? "loading" : studio ? "studio" : "classic"}>
    {solving && finish && <FinishStudy finish={finish} back={() => returnToFilm()} makeClip={() => returnToFilm(true)}
      study={() => onStudy(history.length - 1)}/>}
    <section className="screen-preview" aria-label={t("Film preview", "ভিডিও প্রিভিউ")}>
      <div className="screen-frame">
        <button type="button" tabIndex={-1} aria-hidden="true" className="screen-surface" onClick={toggle} disabled={blocked}>
          <canvas ref={canvas} width={portrait ? 704 : 1152} height={portrait ? 880 : 648}/>
        </button>
        {loading && <p role="status">{t("Lighting the board…", "বোর্ড তৈরি হচ্ছে…")}</p>}
        {failed && <p role="alert">{t("Preview unavailable. Open the position to continue.", "প্রিভিউ পাওয়া যায়নি। চালটি বোর্ডে খুলুন।")}</p>}
      </div>
      <div className="screen-timing">
        <span lang="en">{stamp(time / speed)}</span>
        <input type="range" aria-label={t("Film timeline", "ভিডিও টাইমলাইন")} min={0} max={reel.duration} value={time} step="any"
          aria-valuetext={stamp(time / speed) + " · " + subtitle + (detail ? ". " + detail : "")} disabled={blocked}
          onChange={e => jump(+e.target.value)}/>
        <span lang="en">{stamp(reel.duration / speed)}</span>
      </div>
      <div className="screen-deck">
        <div className="screen-transport">
          <button type="button" disabled={blocked || time === 0} onClick={() => step(false)} aria-label={t("Previous move", "আগের চাল")}><StepBack size={18}/></button>
          <button type="button" className="screen-play" ref={playButton} disabled={blocked} onClick={toggle} aria-label={label} title={label + " (K)"}>
            {playing ? <Pause fill="currentColor" size={18}/> : stopped ? <RotateCcw size={19}/> : <Play fill="currentColor" size={18}/>}
          </button>
          <button type="button" disabled={blocked || stopped} onClick={() => step(true)} aria-label={t("Next move", "পরের চাল")}><StepForward size={18}/></button>
        </div>
        <span className="screen-subtitle" aria-live={playing ? "off" : "polite"}>{subtitle}</span>
        <div className="screen-switches">
          <select lang="en" aria-label={t("Film speed", "ভিডিওর গতি")} value={speed} disabled={busy} onChange={e => retime(+e.target.value)}>
            {[.5, 1, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
          <button type="button" onClick={toggleSound} disabled={busy} aria-pressed={sound} aria-label={t("Film sound", "ভিডিওর সাউন্ড")} title={t("Film sound", "ভিডিওর সাউন্ড")}>
            {sound ? <Volume2 size={19}/> : <VolumeX size={19}/>}
          </button>
        </div>
      </div>
      <div className="screen-links">
        {finish && <button type="button" className="screen-puzzle" disabled={busy} ref={finishButton}
          onClick={() => { pause(); solve(true); }}><Puzzle size={17}/>{t("Find the finish", "শেষ চাল খুঁজুন")}</button>}
        <button type="button" className="screen-board" disabled={busy} onClick={study}>
          {t("Study this position", "এই অবস্থান বিশ্লেষণ করুন")}
          <span lang="en">{frame.ply ? notationFor(full.shots[frame.ply - 1]) : ""}<ArrowUpRight size={16}/></span>
        </button>
      </div>
    </section>
    <section className="screen-edit" aria-label={t("Edit film", "ভিডিও সম্পাদনা")}>
      <fieldset disabled={busy}>
        <legend><Scissors size={15}/>{t("Clip", "ভিডিওর অংশ")}<span lang="en">{stamp(reel.duration / speed)}</span></legend>
        <div className="cut-duo">
          <label>{t("First move", "প্রথম চাল")}
            <select lang="en" value={from + 1} onChange={e => cut(+e.target.value - 1, Math.max(to, +e.target.value))}>{options}</select>
          </label>
          <label>{t("Last move", "শেষ চাল")}
            <select lang="en" value={to} onChange={e => cut(Math.min(from, +e.target.value - 1), +e.target.value)}>{options}</select>
          </label>
        </div>
        {history.length > 1 && <div className="cut-row">
          <button type="button" className="cut-text" onClick={() => cut(0, history.length)}>{t("Whole game", "পুরো খেলা")}</button>
          {history.length > 8 && <button type="button" className="cut-text" onClick={() => cut(history.length - 8, history.length)}>{t("Last 8 plies", "শেষ ৮ অর্ধচাল")}</button>}
          <button type="button" className="cut-text" onClick={() => {
            const ply = frame.intro && at > 0 && from === 0 && to === history.length ? at : frame.shot.ply;
            cut(ply - 1, ply);
          }}>{t("One move", "একটি চাল")}</button>
        </div>}
        {finish && plain.complete && <div className="cut-think">
          <label className="cut-row">
            <span><Timer size={16}/>{t("Thinking time", "ভাবার সময়")}</span>
            <select value={thinkTime} onChange={e => {
              const seconds = Number(e.target.value) as 0 | 5 | 10;
              setThinkTime(seconds);
              jump(seconds ? plain.shots.at(-1)!.start : 0);
            }}>
              <option value="0">{t("Off", "বন্ধ")}</option>
              <option value="5">{t("5 seconds", "৫ সেকেন্ড")}</option>
              <option value="10">{t("10 seconds", "১০ সেকেন্ড")}</option>
            </select>
          </label>
          <p>{t("Add a countdown before checkmate in the preview and export.", "প্রিভিউ ও ভিডিওতে শেষ চালের আগে দর্শককে ভাবার সময় দিন।")}</p>
          <button type="button" className="cut-explain" aria-pressed={explain} disabled={blocked}
            onClick={() => {
              setExplain(!explain);
              jump(explain ? after(reel.shots.at(-1)!) : reel.end + checkHold * diagramSeconds * speed);
              canvas.current?.closest("dialog")?.scrollTo(0, 0);
            }}>
            <Focus size={17}/>{t("Explain mate", "মাতের ব্যাখ্যা")}<span>{t("+6s", "+৬ সে")}</span>
          </button>
          {explain && <p>{t("The video shows who gives check and why the king has no escape.", "ভিডিওতে দেখুন কে চেক দিচ্ছে আর রাজার সব পথ কীভাবে বন্ধ হয়েছে।")}</p>}
        </div>}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>{t("Framing", "ফ্রেম")}</legend>
        <div className="cut-duo">
          <button type="button" lang="en" aria-pressed={!portrait} onClick={() => orient(false)}><RectangleHorizontal size={17}/>16:9</button>
          <button type="button" lang="en" aria-pressed={portrait} onClick={() => orient(true)}><RectangleVertical size={17}/>4:5</button>
        </div>
        <div className="cut-camera">
          <select aria-label={t("Camera", "ক্যামেরা")} value={stage === "flat" ? "classic" : camera} onChange={e => choose(e.target.value as Camera)}>
            <option value="cinema" disabled={stage === "flat"}>{t("Moving camera · 3D", "চলমান ক্যামেরা · ৩ডি")}</option>
            <option value="fixed" disabled={stage === "flat"}>{t("Fixed camera · 3D", "স্থির ক্যামেরা · ৩ডি")}</option>
            <option value="classic">{t("Classic · 2D", "ক্লাসিক · ২ডি")}</option>
          </select>
          <button type="button" aria-pressed={reverse} aria-label={t("Flip film board", "ভিডিওর বোর্ড ঘোরান")} title={t("Flip film board", "ভিডিওর বোর্ড ঘোরান")} onClick={() => rotate(!reverse)}><FlipHorizontal2 size={16}/></button>
        </div>
        {stage === "flat" && <p role="status">{t("3D unavailable. Playing in 2D.", "৩ডি পাওয়া যায়নি। ২ডি চালু আছে।")}</p>}
        <label className="cut-names"><input type="checkbox" checked={names} onChange={e => showNames(e.target.checked)}/>{t("Include player names", "খেলোয়াড়দের নাম দেখান")}</label>
      </fieldset>
      {!loading && !failed && <FilmDownload {...{ reel, look, studio, speed, portrait, busy, pause, setBusy, fallback }}/>}
      <p>{t("Made on this device. Your game stays here.", "এই ডিভাইসেই ভিডিও তৈরি হয়। খেলা আপলোড করা হয় না।")}</p>
    </section>
  </div>;
}
