"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarClock, Check, ChevronRight, Lightbulb, RotateCcw, StepForward, Trash2, TrendingUp } from "lucide-react";
import { Chess, notation, parseMove, type Color, type Move, type PlayMove } from "@/lib/chess";
import { studyRecord } from "@/lib/film-lessons";
import { qualityNames, qualitySymbols, type MoveGrade } from "@/lib/review";
import {
  mergeRetries, readRetries, RETRY_LIMIT, retryKey, reviewedPositions,
  scheduleRetry, tryRetry, writeRetries, type Retry
} from "@/lib/retries";
import Board from "../Board";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Frame, Player } from "./controls";

export function usePractisePositions() {
  const { t } = usePreferences();
  const { train, notice } = useDesk();
  return (picked: Retry[]) => {
    if (!picked.length) {
      notice(t("This position cannot be loaded.", "এই অবস্থানটি খোলা যায়নি।"));
      return;
    }
    const old = readRetries();
    const items = mergeRetries(old, picked);
    const keys = new Set(items.map(v => retryKey(v.fen)));
    if (picked.some(v => !keys.has(retryKey(v.fen)))) {
      notice(t("Practice list full. Remove a position in Training first.", "তালিকা পূর্ণ। আগে ট্রেনিং থেকে একটি অবস্থান সরান।"));
      return;
    }
    if (!writeRetries(items)) {
      notice(t("Could not save practice positions. Check browser storage.", "অবস্থান রাখা যায়নি। ব্রাউজারের স্টোরেজ দেখুন।"));
      return;
    }
    train(picked.length === 1 ? retryKey(picked[0].fen) : undefined);
  };
}

export function SaveRetries({ history, grades, side }: { history: Move[]; grades: MoveGrade[]; side?: Color }) {
  const { t } = usePreferences();
  const save = usePractisePositions();
  const positions = useMemo(() => reviewedPositions(grades, history), [grades, history]);
  const [filter, choose] = useState<Color | "both">(side || "both");
  const picked = positions.filter(v => filter === "both" || v.fen.split(" ")[1] === filter);
  if (!positions.length) return null;
  return <div className="save-retries">
    <select aria-label={t("Moves to practise", "যে পক্ষের চাল অনুশীলন করবেন")} value={filter} onChange={e => choose(e.target.value as Color | "both")}>
      <option value="both">{t("Both sides", "দুই পক্ষ")}</option>
      <option value="w">{t("White", "সাদা")}</option>
      <option value="b">{t("Black", "কালো")}</option>
    </select>
    <button type="button" className="desk-button highlight" disabled={!picked.length} onClick={() => save(picked)}>
      <RotateCcw size={15}/>{t("Practise mistakes", "ভুলগুলো চর্চা করুন")} · {picked.length}
    </button>
    <small>{t("Save these positions in this browser and try them without hints.", "এই ব্রাউজারে অবস্থানগুলো রেখে ইঙ্গিত ছাড়া আবার খেলুন।")}</small>
  </div>;
}

function dueLabel(due: number, now: number, bn: boolean) {
  const minutes = Math.ceil((due - now) / 60000);
  if (minutes <= 0) return bn ? "এখন" : "Due now";
  if (minutes < 60) return minutes + (bn ? " মি." : " min");
  if (minutes < 1440) return Math.ceil(minutes / 60) + (bn ? " ঘণ্টা" : " h");
  return Math.ceil(minutes / 1440) + (bn ? " দিন" : " d");
}

type RoundProps = {
  item: Retry; items: Retry[]; now: number;
  select: (v: Retry) => void;
  complete: (clean: boolean) => void;
  remove: () => void;
};

function Round({ item, items, now, select, complete, remove }: RoundProps) {
  const { t, cue, bn } = usePreferences();
  const { style, look } = useDesk();
  const [flip, rotate] = useState(item.fen.split(" ")[1] === "b");
  const [hint, show] = useState(false);
  const [assisted, mark] = useState(false);
  const [miss, wrong] = useState("");
  const [answer, finish] = useState<Move>();
  const [confirm, ask] = useState(false);
  const start = useMemo(() => new Chess(item.fen), [item.fen]);
  const black = start.turn() === "b";
  const side = black ? t("Black to move", "কালোর চাল") : t("White to move", "সাদার চাল");
  const san = notation(start, item.line);
  const original = notation(start, [item.played])[0];
  const due = items.filter(v => v.due <= now);
  const next = due.find(v => v !== item);
  const position = items.indexOf(item);
  const play = (move: string, reveal = false) => {
    if (answer) return;
    const { move: attempt, accepted } = tryRetry(item, move);
    if (!accepted) {
      wrong(attempt.san);
      mark(true);
      cue("error");
      return;
    }
    const guided = assisted || reveal;
    mark(guided);
    finish(attempt);
    complete(!guided);
    cue(guided ? "move" : "success");
  };
  const onPlay: PlayMove = (from, to, promotion) => play(from + to + (promotion || ""));
  const panel = <div className="training lesson-panel">
    <div className="recall-kicker"><CalendarClock size={17}/><span className="label">{t("My mistakes", "নিজের ভুল")}</span><span className="mono">{due.length} {t("due", "বাকি")}</span></div>
    <div className="training-title">
      <h2>{answer ? assisted ? t("Line found", "সঠিক চাল") : t("Well played", "দারুণ চাল") : t("Your move", "আপনার চাল")}<i>.</i></h2>
      <p role="status">{answer ? t("Next review in ", "আবার অনুশীলন করুন ") + dueLabel(item.due, now, bn) + (bn ? " পরে।" : ".") :
        miss ? miss + t(" differs from the saved line. Try another move.", " সেভ করা লাইনে নেই। অন্য চাল চেষ্টা করুন।") :
        t("Find the first move from your Stockfish review. A checkmate also counts.", "Stockfish রিভিউয়ের প্রথম চালটি খুঁজুন। অন্যভাবে মাত করলেও হবে।")}</p>
    </div>
    <div className="recall-stats">
      <span>{t("Move", "চাল")} <b lang="en">{item.fen.split(" ")[5]}{black ? "…" : "."}</b></span>
      <span>{t("Depth", "গভীরতা")} <b>{item.depth}</b></span>
      <span>{t("Unaided", "সাহায্য ছাড়া")} <b>{item.clean}/{item.attempts}</b></span>
    </div>
    {answer ? <>
      <div className="recall-result">
        <div><span>{t("Original", "আগের চাল")}</span><b lang="en">{original}</b><span className={"quality-badge quality-" + item.quality}>{t(...qualityNames[item.quality])}</span></div>
        <div><span>{t("This time", "এবার")}</span><b lang="en">{answer.san}</b><Check size={17}/></div>
        <p>{t("Reviewed line", "রিভিউয়ের লাইন")} <b lang="en">{san.join("  ")}</b></p>
      </div>
      {next ? <button className="desk-button highlight" onClick={() => select(next)}>{t("Next position", "পরের অবস্থান")}<ArrowRight size={17}/></button> :
        <p className="recall-finished"><Check size={17}/>{t("All caught up for now.", "এখনকার চর্চা শেষ।")}</p>}
      <button className="desk-button" onClick={() => look(studyRecord(item.fen, item.line), 0)}><TrendingUp size={17}/>{t("Explore the line", "লাইন বিশ্লেষণ করুন")}</button>
    </> : <div className="recall-actions">
      <button className="desk-button" aria-pressed={hint} onClick={() => { show(!hint); mark(true); cue("switch"); }}><Lightbulb size={16}/>{hint ? t("Hide hint", "ইঙ্গিত লুকান") : t("Hint", "ইঙ্গিত")}</button>
      <button className="desk-button" onClick={() => play(item.line[0], true)}><StepForward size={16}/>{t("Show move", "চাল দেখুন")}</button>
    </div>}
    <details className="recall-list" open={!!answer && !next}>
      <summary>{t("Saved positions", "রাখা অবস্থান")} · {items.length} / {RETRY_LIMIT}</summary>
      <div className="lesson-picker">{items.map((v, i) => <button key={retryKey(v.fen)} aria-pressed={i === position} onClick={() => select(v)}>
        <span className="mono">{qualitySymbols[v.quality]}</span>
        {v.fen.split(" ")[1] === "w" ? t("White", "সাদা") : t("Black", "কালো")} · {v.fen.split(" ")[5]}
        <small>{dueLabel(v.due, now, bn)}</small><ChevronRight size={14}/>
      </button>)}</div>
      {confirm ? <div className="recall-actions">
        <button className="desk-button" onClick={remove}>{t("Remove this one", "এটি সরান")}</button>
        <button className="desk-button" onClick={() => ask(false)}>{t("Cancel", "বাতিল")}</button>
      </div> : <button className="slim-link" onClick={() => ask(true)}><Trash2 size={14}/>{t("Remove selected position", "বাছাই করা অবস্থান সরান")}</button>}
    </details>
    <p className="desk-note">{t("Saved here only. A miss or hint brings the position back in ten minutes. Unaided solves space reviews from one to thirty days.", "শুধু এই ব্রাউজারে সেভ থাকে। ভুল বা ইঙ্গিত নিলে দশ মিনিট পর আবার আসবে। নিজে পারলে ব্যবধান এক থেকে ত্রিশ দিন পর্যন্ত বাড়বে।")}</p>
  </div>;
  return <Frame flip={flip} rotate={() => rotate(!flip)} panel={panel} finished={!!answer}
    tools={<span className="ready-hint">{answer ? answer.san : side}</span>}>
    <Player side={flip ? "w" : "b"} name={flip ? t("White", "সাদা") : t("Black", "কালো")}/>
    <Board {...style} flip={flip} fen={answer?.after || item.fen} onPlay={onPlay} disabled={!!answer} last={answer} hint={!answer && hint ? parseMove(item.line[0]) : undefined}/>
    <Player side={flip ? "b" : "w"} name={flip ? t("Black", "কালো") : t("White", "সাদা")}/>
  </Frame>;
}

export default function RetryPractice() {
  const { t } = usePreferences();
  const { notice, navigate, retryPosition } = useDesk();
  const [items, setItems] = useState(() => readRetries());
  const [now, tick] = useState(Date.now);
  // A newly due position should never interrupt a move in progress.
  const [key, setKey] = useState(() => retryPosition || (items.length ? retryKey((items.find(v => v.due <= now) || items[0]).fen) : ""));
  const [round, reset] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const item = items.find(v => retryKey(v.fen) === key) || items.find(v => v.due <= now) || items[0];
  function select(v: Retry) {
    setKey(retryKey(v.fen));
    reset(i => i + 1);
    window.scrollTo({top: 0, behavior: "instant"});
  }
  function save(next: Retry[]) {
    setItems(next);
    if (!writeRetries(next)) notice(t("Could not save changes on this device.", "এই ডিভাইসে পরিবর্তন সেভ হয়নি।"));
  }
  function complete(clean: boolean) {
    const current = Date.now();
    tick(current);
    setKey(retryKey(item.fen));
    save(items.map(v => v === item ? scheduleRetry(v, clean, current) : v));
  }
  if (!item) return <section className="recall-empty">
    <span className="label">{t("My mistakes", "নিজের ভুল")}</span>
    <h2>{t("Bring a game", "একটি খেলা আনুন")}<i>.</i></h2>
    <p>{t("Review a game in Analysis, then choose Practise mistakes. Return here to replay the positions without the answers on screen.", "বিশ্লেষণে একটি খেলা রিভিউ করে ‘ভুলগুলো চর্চা করুন’ চাপুন। উত্তর না দেখে সেই চালগুলো আবার খেলতে এখানে ফিরুন।")}</p>
    <div><button className="desk-button highlight" onClick={() => navigate("analysis")}>{t("Open analysis", "বিশ্লেষণ খুলুন")}<ArrowRight size={17}/></button>
    <button className="desk-button" onClick={() => navigate("training", 3)}>{t("Try a film study", "ভিডিওর পাঠ খেলুন")}</button></div>
  </section>;
  return <Round key={retryKey(item.fen) + round} {...{item, items, now, select, complete}}
    remove={() => {
      const remaining = items.filter(v => v !== item);
      save(remaining);
      if (remaining.length) select(remaining.find(v => v.due <= now) || remaining[0]);
    }}/>;
}
