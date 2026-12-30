"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, Check, Cuboid, Lightbulb, Play, RotateCcw } from "lucide-react";
import { PLAY } from "@/lib/config";
import { filmLessons } from "@/lib/film-lessons";
import { type FilmId, filmClock, films } from "@/lib/films";
import Board from "./Board";
import { useFilmLesson } from "./useFilmLesson";
import { usePreferences } from "./Preferences";

export default function FilmPuzzle({ id, time, resume }: { id: FilmId; time: number; resume: () => void }) {
  const { t } = usePreferences();
  const lesson = filmLessons.find(item => item.slug === id)!;
  const { board, at, line, history, done, refuted, missed, help, waiting, guided, prompt, rewind, saveError, hint } = useFilmLesson(lesson);
  const [studio, setStudio] = useState(false);
  const heading = useId();
  const promptId = useId();
  const root = useRef<HTMLDivElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  function focusBoard() {
    const node = root.current!;
    node.focus({ preventScroll: true });
    const rect = node.getBoundingClientRect();
    if (rect.top < 64 || rect.bottom > innerHeight) {
      node.scrollIntoView({ block: rect.height > innerHeight - 70 ? "start" : "center", behavior: "instant" });
    }
  }
  useEffect(() => { focusBoard(); }, []);
  useEffect(() => {
    const button = refuted ? retryButton.current : done ? resumeButton.current : null;
    if (!button || !root.current?.contains(document.activeElement)) return;
    button.focus({ preventScroll: true });
    // A longer explanation can push the next step off a short phone screen
    // or below the scrollport of the cinema dialog.
    const dialog = button.closest("dialog");
    const bottom = dialog?.getBoundingClientRect().bottom ?? innerHeight;
    if (button.getBoundingClientRect().bottom > bottom - 8) {
      button.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [done, refuted]);
  const restart = () => {
    rewind();
    requestAnimationFrame(() => { if (root.current) focusBoard(); });
  };
  const theme = id === "passing" ? "sand" : id === "castle" ? "slate" : "sage";
  return <div className={"film-puzzle " + theme} role="group" tabIndex={-1}
    aria-labelledby={heading} aria-describedby={promptId} ref={root}>
    <div className="film-puzzle-board">
      <Board {...board} show3d={studio} theme={theme} label={t("Film position","ভিডিওর পজিশন")}/>
    </div>
    <div className="film-puzzle-copy">
      <div className="film-bookmark mono"><i/>{filmClock(time)}<span>/</span>{filmClock(films[id].seconds)}</div>
      <h3 id={heading}>{done ? t("Checkmate.", "কিস্তিমাত।") : refuted ? t("Black escapes.", "কালো পালিয়েছে।") : waiting ? t("Black replies.", "কালোর জবাব।") : t("White to move.", "সাদার চাল।")}</h3>
      <p id={promptId} className={missed || refuted ? "retry" : ""} role="status">{prompt}</p>
      <div className="film-played mono" lang="en" aria-label={t("Played moves", "খেলা চাল")}>
        {line.map((_, i) => <span key={i} aria-current={i === at ? "step" : undefined}>{history[i] || "· · ·"}</span>)}
        {done && !guided && !saveError && <Check size={19} aria-label={t("Solved without help","সাহায্য ছাড়াই সমাধান")}/>}
      </div>
      {saveError && <p role="alert">{saveError}</p>}
      <div className="film-puzzle-tools">
        {!done && !refuted && <button type="button" onClick={hint} disabled={waiting} aria-pressed={help}>
          <Lightbulb size={16}/>{help ? t("Hide hint", "ইঙ্গিত লুকান") : t("Hint", "ইঙ্গিত")}
        </button>}
        {!refuted && <button type="button" onClick={restart}><RotateCcw size={15}/>{t("Start over", "আবার শুরু")}</button>}
        <button type="button" onClick={() => setStudio(!studio)} aria-pressed={studio} aria-label={t("Studio 3D", "স্টুডিও ৩ডি")}>
          <Cuboid size={16}/>{t("3D", "৩ডি")}
        </button>
      </div>
      <div className="film-puzzle-next">
        {refuted && <button ref={retryButton} type="button" onClick={restart}><RotateCcw size={15}/>{t("Try again", "আবার চেষ্টা করুন")}</button>}
        <button ref={resumeButton} type="button" onClick={resume}><Play size={15} fill="currentColor"/>{t("Continue film", "ভিডিও চালান")}</button>
        {done && <a href={PLAY + "?mode=coach&n=" + films[id].lesson + "&board=studio"}>{t("Ask ChessMind","চেসমাইন্ডকে জিজ্ঞেস করুন")}<ArrowUpRight size={16}/></a>}
      </div>
    </div>
  </div>;
}
