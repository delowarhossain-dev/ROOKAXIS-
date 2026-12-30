"use client";

import { useEffect, useMemo, useState } from "react";
import { Chess, type PlayMove } from "@/lib/chess";
import type { FilmId } from "@/lib/films";
import { type FilmLesson, filmLessons, lessonStart } from "@/lib/film-lessons";
import { readStore, writeStore } from "@/lib/storage";
import { usePreferences } from "./Preferences";
import { useTrainer } from "./useTrainer";

function progress() {
  const raw = readStore<unknown>("filmLessons", []);
  return filmLessons.filter(lesson => Array.isArray(raw) && raw.includes(lesson.slug)).map(lesson => lesson.slug);
}

// Both boards must agree on legal replies, underpromotion feedback and checkmarks.
// Mount a fresh instance for each film so pending replies never cross positions.
export function useFilmLesson(lesson: FilmLesson) {
  const { t } = usePreferences();
  const fen = useMemo(() => lessonStart(lesson), [lesson]);
  const trainer = useTrainer(fen, lesson.san, false, true);
  const { at, done, missed, help, waiting, hint, reset, follow, game, guided } = trainer;
  const [draw, setDraw] = useState("");
  const [solved, setSolved] = useState<FilmId[]>([]);
  const [saveError, setSaveError] = useState(false);
  const step = Math.floor(at / 2);
  const history = game.history();
  useEffect(() => { setSolved(progress()); }, []);
  useEffect(() => {
    if (!done || guided) return;
    const saved = progress();
    if (saved.includes(lesson.slug)) return;
    const next = [...saved, lesson.slug];
    if (writeStore("filmLessons", next)) setSolved(next);
    else setSaveError(true);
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
  const prompt = done ? t(...lesson.ending) : waiting ? t("Only one legal reply…", "একমাত্র বৈধ চাল…") :
    draw ? draw + t(" is stalemate. Try a piece that gives check.", " দিলে স্টেলমেট। চেক দিতে পারে এমন ঘুঁটি বাছুন।") :
    help ? t(...lesson.clues[step]) : missed ? t("Try another move. ", "অন্য চাল দিন। ") + t(...lesson.clues[step]) : t(...lesson.prompts[step]);
  return {
    board: { ...trainer.props, onPlay: play },
    at, history, done, missed, help, waiting, guided, prompt, solved, rewind,
    saveError: saveError ? t("Progress could not be saved.", "অগ্রগতি সেভ হয়নি।") : "",
    hint: () => { setDraw(""); hint(); },
    follow: () => { setDraw(""); follow(); }
  };
}
