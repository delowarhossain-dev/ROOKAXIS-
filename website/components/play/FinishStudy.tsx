"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Box, Clapperboard, Lightbulb, RotateCcw, Undo2 } from "lucide-react";
import { soundFor, type Square, type Turn } from "@/lib/chess";
import { tryFinish, type Finish, type FinishAttempt } from "@/lib/finish";
import Board from "../Board";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";

type Props = {
  finish: Finish;
  back: () => void;
  makeClip: () => void;
  study: () => void;
};

export default function FinishStudy({ finish, back, makeClip, study }: Props) {
  const { t, cue } = usePreferences();
  const { style } = useDesk();
  const title = useId();
  const position = useRef<HTMLDivElement>(null);
  const [studio, setStudio] = useState(false);
  const [attempt, setAttempt] = useState<FinishAttempt>();
  const [help, setHelp] = useState<"hint" | "answer">();
  const [reply, showReply] = useState(false);
  const [square, inspect] = useState<Square>();
  const [retried, setRetried] = useState(false);
  const { played } = finish;
  const black = played.color === "b";
  const net = attempt?.net;
  const exit = net?.exits.find(item => item.square === square);
  const last = reply && attempt?.reply ? attempt.reply : attempt?.move;
  const hint: Turn | undefined = exit ? { from: exit.guards[0] ?? exit.square, to: exit.square } :
    !attempt && help === "hint" ? { from: played.from, to: played.from } : undefined;
  const prompt = black ? t("Black to move", "কালোর চাল") : t("White to move", "সাদার চাল");
  const label = !attempt ? t("Mate in one", "এক চালে মাত") :
    net ? help === "answer" ? t("Game solution", "খেলায় দেওয়া চাল") :
      help === "hint" ? t("Solved with a hint", "ইঙ্গিত নিয়ে সমাধান") :
      retried ? t("Solved on retry", "আবার চেষ্টা করে সমাধান") : t("Solved", "সমাধান হয়েছে") :
    attempt.end ? t("Draw", "ড্র") : attempt.check ? t("Check, but no mate", "চেক হয়েছে, মাত হয়নি") : t("No check", "চেক হয়নি");

  function focusPuzzle() {
    position.current?.closest("dialog")?.scrollTo(0, 0);
    position.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    const id = requestAnimationFrame(focusPuzzle);
    return () => cancelAnimationFrame(id);
  }, []);

  function play(uci: string, reveal = false) {
    const next = tryFinish(finish, uci);
    if (!next || attempt) return;
    if (reveal) setHelp("answer");
    setAttempt(next);
    cue(next.mate && !reveal ? "success" : soundFor(next.move));
  }
  function reset() {
    inspect(undefined);
    showReply(false);
    setAttempt(undefined);
    if (net) setHelp(undefined);
    setRetried(true);
    focusPuzzle();
  }

  return <>
    <section className="finish-stage" aria-label={t("Find the finish", "শেষ চাল খুঁজুন")}>
      <div className="finish-toolbar">
        <button type="button" onClick={back}><ArrowLeft size={16}/>{t("Back to film", "ভিডিওতে ফিরুন")}</button>
        <button type="button" aria-pressed={studio} onClick={() => setStudio(!studio)}>
          <Box size={16}/>{t("Studio 3D", "স্টুডিও ৩ডি")}
        </button>
      </div>
      <div className="finish-position" role="group" ref={position} tabIndex={-1} aria-labelledby={title}>
        <Board fen={last?.after ?? finish.fen} label={t("Puzzle board", "ধাঁধার বোর্ড")}
          flip={black} theme={style.theme} show3d={studio} coordinates={true} last={last} hint={hint}
          disabled={!!attempt} onPlay={(from, to, piece) => play(from + to + (piece ?? ""))}/>
      </div>
    </section>
    <section className="finish-panel">
      <div className="finish-outcome" role="status" aria-atomic="true">
        <span className="finish-side"><i data-black={black}/>{attempt ?
          <span lang="en">{finish.number}{black ? "… " : ". "}{attempt.move.san}{reply && attempt.reply && "  " + attempt.reply.san}</span> :
          <>{prompt} · {t("Move", "চাল")} {finish.number}</>}</span>
        <h3 id={title}>{label}</h3>
        {!attempt ? <p>{help === "hint" ?
          t("Start with the piece on ", "প্রথমে এই ঘরের ঘুঁটি চালুন — ") + played.from + "." :
          t("Play the last move on the board. Any checkmate counts.", "বোর্ডে শেষ চালটি দিন। যেকোনো চালে মাত করতে পারলেই সমাধান।")}</p> :
        net ? <>
          {!attempt.original && <p>{t("Another way to win. The game ended with ", "আপনিও মাত করেছেন। খেলায় শেষ চাল ছিল ")}<b lang="en">{played.san}</b>.</p>}
          <p>{t("Check from ", "চেক এসেছে ")}<b lang="en">{net.checks.join(" + ")}</b>{t(". The king on ", " থেকে। ")}
            <b lang="en">{net.king}</b>{t(" has no escape.", " ঘরের রাজা আর পালাতে পারবে না।")}</p>
        </> : <p>{attempt.end?.reason === "stalemate" ?
          t("Stalemate. The king is safe, but there is no legal move.", "স্টেলমেট। রাজা চেকে নেই, কিন্তু কোনো বৈধ চালও নেই।") :
          attempt.end?.reason === "material" ? t("Insufficient material for mate.", "মাত করার মতো ঘুঁটি নেই।") :
          attempt.end ? t("The move ends the game in a draw.", "এই চালে খেলা ড্র হয়ে যায়।") :
          <>{t("One legal reply is ", "একটি বৈধ জবাব হলো ")}<b lang="en">{attempt.reply?.san}</b>.</>}</p>}
      </div>
      {net && <div className="finish-net">
        <h4>{t("Why can’t the king move?", "রাজা কেন সরতে পারে না?")}</h4>
        <div className="finish-flights">
          <div className="finish-map" role="group" aria-label={t("Escape squares", "পালানোর ঘর")}>
            <span lang="en">{net.king}</span>
            {net.exits.map(item => {
              const sign = black ? -1 : 1;
              return <button type="button" key={item.square} lang="en" data-blocked={item.blocked}
                aria-pressed={exit === item} onClick={() => inspect(exit === item ? undefined : item.square)}
                style={{ gridRow: 2 + (Number(net.king[1]) - Number(item.square[1])) * sign,
                  gridColumn: 2 + (item.square.charCodeAt(0) - net.king.charCodeAt(0)) * sign }}>
                {item.square}
              </button>;
            })}
          </div>
          <p aria-live="polite">{exit ? <>
            <b lang="en">{exit.square}</b>{exit.blocked ?
              t(" is occupied by the king’s own piece.", " ঘরে রাজার নিজের ঘুঁটি রয়েছে।") :
              <>{t(" is guarded from ", " ঘরটি পাহারা দিচ্ছে ")}<b lang="en">{exit.guards.join(", ")}</b>.</>}
          </> : t("Select a square to see what stops the king.", "কোন ঘরে কেন যেতে পারবে না, ঘরটি বেছে দেখুন।")}</p>
        </div>
      </div>}
      <div className="finish-controls">
        {!attempt ? <>
          <button type="button" className="desk-button" onClick={() => setHelp("hint")} disabled={!!help}>
            <Lightbulb size={16}/>{t("Hint", "ইঙ্গিত")}
          </button>
          <button type="button" className="desk-button" onClick={() => play(played.lan, true)}>{t("Show answer", "উত্তর দেখুন")}</button>
        </> : <>
          {attempt.reply && <button type="button" className="desk-button" onClick={() => {
            showReply(!reply);
            if (!reply && attempt.reply) cue(soundFor(attempt.reply));
          }}>{reply ? <><Undo2 size={16}/>{t("Undo reply", "জবাব ফিরিয়ে নিন")}</> :
            <>{t("Play ", "চাল দিন ")}<span lang="en">{attempt.reply.san}</span></>}</button>}
          <button type="button" className={"desk-button" + (net ? "" : " highlight")} onClick={reset}>
            <RotateCcw size={16}/>{net ? t("Start over", "আবার শুরু করুন") : t("Try again", "আবার চেষ্টা করুন")}
          </button>
        </>}
      </div>
      <div className="finish-next">
        <button type="button" className="desk-button highlight" onClick={makeClip}>
          <Clapperboard size={17}/>{t("Create puzzle clip", "ধাঁধার ভিডিও বানান")}
        </button>
        <p>{t("Use the game’s last move with a short countdown before the reveal.", "শেষ চাল দেখানোর আগে ভাবার সময় দিয়ে ভিডিও বানান।")}</p>
        <button type="button" className="screen-board" onClick={study}>
          {t("Study this position", "এই অবস্থান বিশ্লেষণ করুন")}<ArrowUpRight size={16}/>
        </button>
      </div>
    </section>
  </>;
}
