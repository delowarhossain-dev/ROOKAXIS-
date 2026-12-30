"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BrainCircuit, Check, ChevronRight, Clapperboard, Lightbulb, RotateCcw, StepForward, TrendingUp } from "lucide-react";
import { filmLessons, lessonRecord, lessonStart, studyRecord } from "@/lib/film-lessons";
import { filmLink, films, nextUnsolved } from "@/lib/films";
import { withBasePath } from "@/lib/config";
import Board from "../Board";
import { useFilmLesson } from "../useFilmLesson";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Frame, Player } from "./controls";

export default function FilmPractice({ index }: { index: number }) {
  const { t } = usePreferences();
  const { style, navigate, look, notice } = useDesk();
  const lesson = filmLessons[index];
  const [flip, rotate] = useState(false);
  const { board, at, line, history, done, refuted, missed, help, waiting, guided, prompt, solved, rewind, saveError, hint, follow } = useFilmLesson(lesson);
  const next = nextUnsolved(lesson.slug, solved);
  useEffect(() => { if (saveError) notice(saveError); }, [saveError, notice]);
  const panel = <div className="training lesson-panel">
    <div className="recall-kicker"><Clapperboard size={17}/><span className="label">{t("Film studies", "ভিডিওর পাঠ")}</span><span className="mono">{String(index + 1).padStart(2,"0")} / {String(filmLessons.length).padStart(2,"0")}</span></div>
    <div className="training-title">
      <h2>{done ? t("Checkmate", "কিস্তিমাত") : refuted ? t("Black escapes", "কালো পালিয়েছে") : t(...lesson.title)}<i>.</i></h2>
      <p className={missed || refuted ? "mistake" : ""} role="status">{prompt}</p>
    </div>
    <div className="lesson-line" lang="en" aria-label={t("Played moves", "খেলা চাল")}>
      {line.map((_, i) => <span key={i} className={at === i ? "next" : ""}>{history[i] || "· · ·"}</span>)}
    </div>
    {refuted ? <>
      <button className="desk-button highlight" onClick={rewind}><RotateCcw size={16}/>{t("Try again", "আবার চেষ্টা করুন")}</button>
      <button className="desk-button" onClick={() => look(studyRecord(lessonStart(lesson),line),at)}><TrendingUp size={17}/>{t("Analyse this attempt","এই চেষ্টা বিশ্লেষণ করুন")}</button>
    </> : done ? <>
      <p className="desk-note">{guided ? t("Play again without help to earn the checkmark.", "টিকচিহ্ন পেতে সাহায্য ছাড়া আবার খেলুন।") : t("Solved without help.", "সাহায্য ছাড়াই মেলালেন।")}</p>
      <button className="desk-button highlight" onClick={() => look(lessonRecord(lesson), lesson.leadIn.length)}><TrendingUp size={17}/>{t("Analyse the full line", "পুরো লাইন বিশ্লেষণ করুন")}</button>
      <button className="desk-button" onClick={() => navigate("training", next ? films[next].lesson : 3 + (index + 1) % filmLessons.length)}>{t("Next study", "পরের পাঠ")}<ArrowRight size={17}/></button>
    </> : <div className="recall-actions">
      <button className="desk-button" disabled={waiting} aria-pressed={help} onClick={hint}><Lightbulb size={16}/>{help ? t("Hide hint", "ইঙ্গিত লুকান") : t("Hint", "ইঙ্গিত")}</button>
      <button className="desk-button" disabled={waiting} onClick={follow}><StepForward size={16}/>{t("Show move", "চাল দেখুন")}</button>
    </div>}
    <div className="recall-actions">
      {!refuted && <button className="slim-link" onClick={rewind}><RotateCcw size={15}/>{t("Start over", "আবার শুরু")}</button>}
      <a className="slim-link" href={withBasePath(filmLink(lesson.slug))}><Clapperboard size={15}/>{t("Watch the film", "ভিডিও দেখুন")}</a>
    </div>
    <button className="slim-link" disabled={waiting} onClick={() => navigate("coach", 3 + index)}>
      <BrainCircuit size={16}/>{t("Explore this position in ChessMind", "ChessMind-এ এই অবস্থান দেখুন")}
    </button>
    <div className="lesson-picker" aria-label={t("Choose a study", "পাঠ বাছুন")}>
      {filmLessons.map((item, i) => <button key={item.slug} aria-pressed={index === i} onClick={() => {
        if (index !== i) navigate("training", 3 + i);
        else rewind();
      }}>
        <span className="mono">0{i + 1}</span>{t(...item.title)}
        {solved.includes(item.slug) ? <Check aria-label={t("Solved", "সমাধান হয়েছে")} size={17}/> : <ChevronRight size={17}/>}
      </button>)}
    </div>
  </div>;
  return <Frame flip={flip} rotate={() => rotate(!flip)} panel={panel} finished={done || refuted}
    tools={<span className="ready-hint">{done ? t("Checkmate", "কিস্তিমাত") : refuted ? t("Black escapes", "কালো পালিয়েছে") : waiting ? t("Replying…", "চাল দিচ্ছে…") : t("White to move", "সাদার চাল")}</span>}>
    <Player side={flip ? "w" : "b"} name={flip ? t("White", "সাদা") : t("Black", "কালো")}/>
    <Board {...style} {...board} flip={flip}/>
    <Player side={flip ? "b" : "w"} name={flip ? t("Black", "কালো") : t("White", "সাদা")}/>
  </Frame>;
}
