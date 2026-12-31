"use client";

import { useEffect, useMemo, useState } from "react";
import { Chess, type PlayMove } from "@/lib/chess";
import { type FilmLesson, lessonStart } from "@/lib/film-lessons";
import { markSolved, useFilmProgress } from "./useFilmProgress";
import { usePreferences } from "./Preferences";
import { useTrainer } from "./useTrainer";

// Both boards must agree on legal replies, underpromotion feedback and checkmarks.
// Mount a fresh instance for each film so pending replies never cross positions.
export function useFilmLesson(lesson: FilmLesson) {
  const { t } = usePreferences();
  const fen = useMemo(() => lessonStart(lesson), [lesson]);
  const asBlack = fen.split(" ")[1] === "b";
  const trainer = useTrainer(fen, lesson.san, asBlack, true, lesson.alternative?.san);
  const { at, line, done, refuted, missed, help, waiting, hint, reset, follow, game, guided } = trainer;
  const [draw, setDraw] = useState("");
  const solved = useFilmProgress();
  const [saveError, setSaveError] = useState(false);
  const step = Math.floor(at / 2);
  const history = game.history();
  useEffect(() => {
    if (done && !guided && !markSolved(lesson.slug)) setSaveError(true);
  }, [done, guided, lesson.slug]);

  const play: PlayMove = (from, to, promote) => {
    if (promote) {
      const test = new Chess(game.fen());
      const result = test.move({ from, to, promotion: promote });
      setDraw(test.isStalemate() ? result.san : "");
    }
    trainer.props.onPlay(from, to, promote);
  };
  const rewind = () => { setDraw(""); setSaveError(false); reset(); };
  const status = done ? t("Checkmate", "কিস্তিমাত") :
    refuted && lesson.alternative ? t(...lesson.alternative.title) :
    waiting ? (asBlack ? t("White replies", "সাদার জবাব") : t("Black replies", "কালোর জবাব")) :
    asBlack ? t("Black to move", "কালোর চাল") : t("White to move", "সাদার চাল");
  const prompt = refuted && lesson.alternative ? t(...lesson.alternative.explanation) :
    done ? t(...lesson.ending) : waiting ? t("Only one legal reply…", "একমাত্র বৈধ চাল…") :
    draw ? draw + t(" is stalemate. Try a piece that gives check.", " দিলে স্টেলমেট। চেক দিতে পারে এমন ঘুঁটি বাছুন।") :
    help ? t(...lesson.clues[step]) : missed ? t("Try another move. ", "অন্য চাল দিন। ") + t(...lesson.clues[step]) : t(...lesson.prompts[step]);
  return {
    board: { ...trainer.props, onPlay: play },
    asBlack, status, at, line, history, done, refuted, missed, help, waiting, guided, prompt, solved, rewind,
    saveError: saveError ? t("Progress could not be saved.", "অগ্রগতি সেভ হয়নি।") : "",
    hint: () => { setDraw(""); hint(); },
    follow: () => { setDraw(""); follow(); }
  };
}
