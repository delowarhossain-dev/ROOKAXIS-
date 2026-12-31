"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Clock3, Puzzle, RotateCcw } from "lucide-react";
import { deskKey } from "@/lib/device-store";
import { collectFinishes, finishQueue, finishResult, type FinishCard, type FinishFilter, type FinishQuestion } from "@/lib/finish-practice";
import { scheduleRecall } from "@/lib/recall";
import { readLibrary, saveFinishRecall } from "@/lib/storage";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import FinishStudy from "./FinishStudy";
import "./screening.css";
import "./finish-practice.css";

type Round = { items: FinishQuestion[]; at: number; grades: ("clean" | "guided" | undefined)[] };
const filters = ["all", "won", "lost"] as const;

export default function FinishPractice() {
  const { t, bn, cue } = usePreferences();
  const { navigate, look, notice } = useDesk();
  const [cards, setCards] = useState<FinishCard[]>();
  const [filter, select] = useState<FinishFilter>("all");
  const [round, setRound] = useState<Round>();
  const [now, tick] = useState(Date.now);
  const [unsaved, setUnsaved] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const question = round?.items[round.at];

  useEffect(() => {
    let request: AbortController;
    function refresh() {
      request?.abort();
      const controller = request = new AbortController();
      setRound(undefined);
      setCards(undefined);
      setUnsaved(false);
      void collectFinishes(readLibrary(), controller.signal).then(result => {
        if (controller.signal.aborted) return;
        setCards(result);
        tick(Date.now());
      });
    }
    const updated = (event: StorageEvent) => {
      if (event.key === null || event.key === deskKey("games")) refresh();
    };
    refresh();
    window.addEventListener("storage", updated);
    return () => {
      request.abort();
      window.removeEventListener("storage", updated);
    };
  }, []);

  useEffect(() => {
    if (question) return;
    tick(Date.now());
    const timer = window.setInterval(() => tick(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, [question]);

  const showingResults = !!round && !question;
  useEffect(() => {
    if (!question && title.current) {
      title.current.focus({ preventScroll: true });
      title.current.scrollIntoView({ block: "nearest" });
    }
  }, [question, showingResults, !!cards]);

  const names = { all: t("All games", "সব খেলা"), won: t("My wins", "আমার জয়"), lost: t("My losses", "আমার হার"),
    shared: t("Saved game", "রাখা খেলা") };
  const locale = bn ? "bn-BD" : "en-GB";
  const number = (value: number) => value.toLocaleString(locale);
  const date = (value: number) => new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short" });
  function due(time: number) {
    const minutes = Math.ceil((time - now) / 60000);
    if (minutes <= 0) return t("Due now", "এখনই");
    if (minutes < 60) return bn ? number(minutes) + " মিনিট পর" : "In " + minutes + " min";
    if (minutes < 1440) return bn ? number(Math.ceil(minutes / 60)) + " ঘণ্টা পর" : "In " + Math.ceil(minutes / 60) + " h";
    return date(time);
  }

  function start(items: FinishQuestion[]) {
    if (!items.length) return;
    cue("open");
    setRound({ items, at: 0, grades: [] });
  }
  function grade(clean: boolean) {
    if (!question || !round || round.grades[round.at]) return;
    const at = Date.now();
    const recall = scheduleRecall(question.recall, clean, at);
    if (!saveFinishRecall(question.examples.map(item => item.game), recall)) {
      setUnsaved(true);
      notice(t("Could not save practice progress.", "অনুশীলনের অগ্রগতি রাখা যায়নি।"));
    }
    setCards(old => old?.map(card => card.key === question.key ? { ...card, recall } : card));
    const grades = [...round.grades];
    grades[round.at] = clean ? "clean" : "guided";
    setRound({ ...round, grades });
    tick(at);
  }
  function next() {
    if (round) setRound({ ...round, at: round.at + 1 });
  }

  const warning = unsaved && <p className="finish-warning" role="alert">{t("Some results are available only until you leave this page.", "কিছু ফল শুধু এই পাতা খোলা থাকা পর্যন্ত দেখা যাবে।")}</p>;
  if (!cards) return <p className="desk-note" role="status">{t("Checking saved games…", "রাখা খেলাগুলো যাচাই করা হচ্ছে…")}</p>;
  if (round && question) {
    const { game, finish } = question;
    const recall = cards.find(card => card.key === question.key)?.recall;
    const result = round.grades[round.at];
    return <div className="screening solving finish-session">
      <FinishStudy key={question.key} finish={finish} back={() => setRound(undefined)}
        makeClip={() => look(game, 0, true)} study={() => look(game, game.moves.length - 1)}
        practice={{ grade, next, last: round.at + 1 === round.items.length, heading: <>
          <div className="finish-round">
            <div><span>{names[finishResult(question)]} · {date(game.date)}</span>
              <span>{number(round.at + 1)} / {number(round.items.length)}</span></div>
            <progress aria-label={t("Positions attempted", "যতটুকু চেষ্টা করেছেন")} max={round.items.length}
              value={round.at + Number(!!result)}/>
            {result && recall && <p role="status">{result === "clean" ? <Check size={15}/> : <Clock3 size={15}/>}
              {t("Next review", "আবার অনুশীলন")} · {due(recall.due)}</p>}
          </div>
          {warning}
        </> }}/>
    </div>;
  }

  const questions = finishQueue(cards, filter, now);
  const ready = questions.filter(item => !item.recall || item.recall.due <= now);
  const fresh = ready.filter(item => !item.recall).length;
  const extra = questions.length - ready.length;
  const independent = round?.grades.filter(val => val === "clean").length ?? 0;
  const guided = round?.grades.filter(val => val === "guided").length ?? 0;
  const again = round?.items.filter((_, i) => round.grades[i] !== "clean")
    .map(item => questions.find(q => q.key === item.key)!).filter(Boolean);

  return <section className="finish-library">
    <div className="finish-intro">
      <span className="recall-kicker label"><Puzzle size={18}/>{t("My finishes", "নিজের খেলার মাত")}</span>
      <h2 ref={title} tabIndex={-1}>{round ? t("Round complete", "অনুশীলন শেষ") :
        <>{t("Find the", "খুঁজে নিন")} <em className="em">{t("last move", "শেষ চাল")}</em></>}<i>.</i></h2>
      {round ? <>
        <div className="run-scoreboard" role="status">
          <div><strong>{number(independent)}</strong><span>{t("Unaided", "সাহায্য ছাড়া")}</span></div>
          <div><strong>{number(guided)}</strong><span>{t("To review", "আবার দেখুন")}</span></div>
          <div><strong>{number(round.items.length - guided - independent)}</strong><span>{t("Skipped", "বাদ দিয়েছেন")}</span></div>
        </div>
        <p>{guided ? t("Revisit missed moves and hints in ten minutes. You can also try them again now.", "ভুল করা আর ইঙ্গিত নেওয়া চালগুলো দশ মিনিট পর আবার আসবে। চাইলে এখনই চেষ্টা করুন।") :
          t("Your next practice times are listed with each game.", "প্রতিটি খেলার পাশে পরের অনুশীলনের সময় দেখুন।")}</p>
        {again && again.length > 0 && <button className="desk-button highlight" onClick={() => start(again)}>
          <RotateCcw size={17}/>{t("Try remaining positions", "বাকি অবস্থানগুলো আবার খেলুন")} · {number(again.length)}
        </button>}
        <button className="desk-button" onClick={() => setRound(undefined)}>{t("Back to my finishes", "সব মাতে ফিরুন")}</button>
      </> : <>
        <p>{t("Replay a checkmate from your library. Lost the game? Take the other side and spot the threat you missed.",
          "লাইব্রেরির কোনো খেলার শেষ চালটি খুঁজে নিন। হেরেছিলেন? এবার প্রতিপক্ষের দিক থেকে দেখুন, কোন হুমকিটা চোখ এড়িয়ে গিয়েছিল।")}</p>
        {!!cards.length && <>
          <div className="desk-switch" role="group" aria-label={t("Game result", "খেলার ফল")}>
            {filters.map(value => <button key={value} aria-pressed={filter === value} onClick={() => select(value)}>{names[value]}</button>)}
          </div>
          {!!questions.length && <div className="run-scoreboard">
            <div><strong>{number(fresh)}</strong><span>{t("New", "নতুন")}</span></div>
            <div><strong>{number(ready.length - fresh)}</strong><span>{t("Due now", "এখনই")}</span></div>
            <div><strong>{number(extra)}</strong><span>{t("Later", "পরে")}</span></div>
          </div>}
          {!!questions.length && <button className="desk-button highlight" onClick={() => start(ready.length ? ready : questions)}>
            {ready.length ? t("Start practice", "অনুশীলন শুরু") : t("Extra practice", "বাড়তি অনুশীলন")} · {number(ready.length || extra)}<ArrowRight size={17}/>
          </button>}
        </>}
        {!questions.length && <button className="desk-button highlight" onClick={() => navigate("computer")}>
          {t("Play a game", "একটি খেলা শুরু করুন")}<ArrowRight size={17}/>
        </button>}
        <button className="slim-link" onClick={() => navigate("library")}>{t("Open library", "লাইব্রেরি খুলুন")}<ArrowUpRight size={16}/></button>
      </>}
      {warning}
    </div>
    {questions.length ? <div className="finish-index">
      <div className="desk-line"><h3>{t("Positions", "অবস্থান")}</h3><span>{number(questions.length)}</span></div>
      <ol>{questions.map(item => <li key={item.key}>
        <button onClick={() => start([item])}>
          <i data-black={item.finish.played.color === "b"} aria-label={item.finish.played.color === "b" ? t("Black", "কালো") : t("White", "সাদা")}/>
          <span><b>{item.game.white} — {item.game.black}</b>
            <small>{date(item.game.date)} · {t("Move", "চাল")} {number(item.finish.number)}</small></span>
          <span>{item.recall ? due(item.recall.due) : t("New", "নতুন")}</span><ArrowUpRight size={16}/>
        </button>
      </li>)}</ol>
      <p className="desk-note">{t("Only the first attempt counts. A miss or hint brings the position back in ten minutes. Unaided solves space reviews up to 30 days apart. Progress stays with the game in this browser.",
        "প্রথম চেষ্টাই গণনা হয়। ভুল করলে বা ইঙ্গিত নিলে দশ মিনিট পর আবার আসবে। সাহায্য ছাড়া পারলে বিরতি বাড়তে বাড়তে ৩০ দিন হয়। অগ্রগতি এই ব্রাউজারেই খেলার সঙ্গে থাকে।")}</p>
    </div> : <div className="finish-empty">
      <h3>{cards.length ? t("No matching games yet", "এমন খেলা এখনও নেই") : t("No saved checkmates yet", "এখনও কোনো মাত রাখা হয়নি")}</h3>
      <p>{cards.length ? t("Wins and losses include games against a computer or online opponent where your side is known.", "কম্পিউটার বা অনলাইন প্রতিপক্ষের বিরুদ্ধে আপনার রং জানা থাকলেই জয় আর হার আলাদা করে দেখানো হয়।") :
        t("Play to checkmate or import a finished PGN in Analysis and save it to your library. Resignations and draws stay out of this collection.", "মাত হওয়া পর্যন্ত খেলুন। অথবা বিশ্লেষণে একটি শেষ হওয়া PGN এনে লাইব্রেরিতে রাখুন। হার মেনে নেওয়া বা ড্র হওয়া খেলা এখানে আসে না।")}</p>
      <button className="slim-link" onClick={() => cards.length ? select("all") : navigate("training", 3)}>
        {cards.length ? names.all : t("Try a film study", "ভিডিও থেকে অনুশীলন করুন")}<ArrowRight size={16}/>
      </button>
    </div>}
  </section>;
}
