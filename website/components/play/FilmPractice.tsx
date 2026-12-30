"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BrainCircuit, Check, ChevronRight, Clapperboard, Lightbulb, RotateCcw, StepForward, TrendingUp } from "lucide-react";
import { Chess, type PlayMove } from "@/lib/chess";
import { filmLessons, lessonRecord, lessonStart } from "@/lib/film-lessons";
import { readStore, writeStore } from "@/lib/storage";
import { filmLink } from "@/lib/films";
import { withBasePath } from "@/lib/config";
import Board from "../Board";
import { useTrainer } from "../useTrainer";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Frame, Player } from "./controls";

function progress() {
  const raw = readStore<unknown>("filmLessons", []);
  return filmLessons.filter(lesson => Array.isArray(raw) && raw.includes(lesson.slug)).map(lesson => lesson.slug);
}

export default function FilmPractice({ index }: { index: number }) {
  const { t } = usePreferences();
  const { style, navigate, look, notice } = useDesk();
  const lesson = filmLessons[index];
  const fen = useMemo(() => lessonStart(lesson), [lesson]);
  const trainer = useTrainer(fen, lesson.san, false, true);
  const { at, done, missed, help, waiting, hint, reset, follow, game, guided } = trainer;
  const [flip, rotate] = useState(false);
  const [draw, setDraw] = useState("");
  const [solved, setSolved] = useState<string[]>([]);
  const step = Math.floor(at / 2);
  const promotion = lesson.slug === "fourth";
  const history = game.history();
  useEffect(() => { setSolved(progress()); }, []);
  useEffect(() => {
    if (!done || guided) return;
    const saved = progress();
    if (saved.includes(lesson.slug)) return;
    const next = [...saved, lesson.slug];
    setSolved(next);
    if (!writeStore("filmLessons", next)) notice(t("Progress could not be saved.", "অগ্রগতি সেভ হয়নি।"));
  }, [done, guided, lesson.slug, notice, t]);

  const play: PlayMove = (from, to, promote) => {
    if (promotion) {
      const test = new Chess(fen);
      const result = test.move({ from, to, promotion: promote });
      setDraw(test.isStalemate() ? result.san : "");
    }
    trainer.props.onPlay(from, to, promote);
  };
  const rewind = () => { setDraw(""); reset(); };
  const prompt = done ? t(...lesson.ending) : waiting ? t("Only one legal reply…", "একমাত্র বৈধ চাল…") :
    draw ? draw + t(" is stalemate. Try a piece that gives check.", " দিলে স্টেলমেট। চেক দিতে পারে এমন ঘুঁটি বাছুন।") :
    help ? t(...lesson.clues[step]) : missed ? t("Try another move. ", "অন্য চাল দিন। ") + t(...lesson.clues[step]) : t(...lesson.prompts[step]);
  const panel = <div className="training lesson-panel">
    <div className="recall-kicker"><Clapperboard size={17}/><span className="label">{t("Film studies", "ভিডিওর পাঠ")}</span><span className="mono">{String(index + 1).padStart(2,"0")} / {String(filmLessons.length).padStart(2,"0")}</span></div>
    <div className="training-title">
      <h2>{done ? t("Checkmate", "কিস্তিমাত") : t(...lesson.title)}<i>.</i></h2>
      <p className={missed ? "mistake" : ""} role="status">{prompt}</p>
    </div>
    <div className="lesson-line" lang="en" aria-label={t("Played moves", "খেলা চাল")}>
      {lesson.san.map((_, i) => <span key={i} className={at === i ? "next" : ""}>{history[i] || "· · ·"}</span>)}
    </div>
    {done ? <>
      <p className="desk-note">{guided ? t("Play again without help to earn the checkmark.", "টিকচিহ্ন পেতে সাহায্য ছাড়া আবার খেলুন।") : t("Solved without help.", "সাহায্য ছাড়াই মেলালেন।")}</p>
      <button className="desk-button highlight" onClick={() => look(lessonRecord(lesson), lesson.leadIn.length)}><TrendingUp size={17}/>{t("Analyse the full line", "পুরো লাইন বিশ্লেষণ করুন")}</button>
      <button className="desk-button" onClick={() => navigate("training", 3 + (index + 1) % filmLessons.length)}>{t("Next study", "পরের পাঠ")}<ArrowRight size={17}/></button>
    </> : <div className="recall-actions">
      <button className="desk-button" disabled={waiting} aria-pressed={help} onClick={() => { setDraw(""); hint(); }}><Lightbulb size={16}/>{help ? t("Hide hint", "ইঙ্গিত লুকান") : t("Hint", "ইঙ্গিত")}</button>
      <button className="desk-button" disabled={waiting} onClick={() => { setDraw(""); follow(); }}><StepForward size={16}/>{t("Show move", "চাল দেখুন")}</button>
    </div>}
    <div className="recall-actions">
      <button className="slim-link" onClick={rewind}><RotateCcw size={15}/>{t("Start over", "আবার শুরু")}</button>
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
  return <Frame flip={flip} rotate={() => rotate(!flip)} panel={panel} finished={done}
    tools={<span className="ready-hint">{done ? t("Checkmate", "কিস্তিমাত") : waiting ? t("Replying…", "চাল দিচ্ছে…") : t("White to move", "সাদার চাল")}</span>}>
    <Player side={flip ? "w" : "b"} name={flip ? t("White", "সাদা") : t("Black", "কালো")}/>
    <Board {...style} {...trainer.props} flip={flip} onPlay={play}/>
    <Player side={flip ? "b" : "w"} name={flip ? t("Black", "কালো") : t("White", "সাদা")}/>
  </Frame>;
}
