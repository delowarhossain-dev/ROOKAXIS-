"use client";

import { useId, useMemo, useState } from "react";
import { ArrowUpRight, ChartNoAxesCombined, ChevronLeft, ChevronRight, Clapperboard, RotateCcw } from "lucide-react";
import { replay } from "@/lib/chess";
import { filmLessons, lessonRecord } from "@/lib/film-lessons";
import { defaultPerspective, insights, moveLabel, personalSide, type Perspective, type Sample } from "@/lib/insights";
import { reviewedPositions } from "@/lib/retries";
import type { MoveGrade } from "@/lib/review";
import type { LibraryGame } from "@/lib/saved-review";
import { REPORT_LIMIT } from "@/lib/storage";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { QualityBadge } from "./GameReport";
import { usePractisePositions } from "./RetryPractice";

const percent = (n: number) => n.toFixed(1) + "%";
const date = (s: Sample, bn: boolean) => new Date(s.record.date).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });

function Trend({ samples }: { samples: Sample[] }) {
  const { t, bn } = usePreferences();
  const { look } = useDesk();
  const fill = useId();
  const [selected, select] = useState<number>();
  const single = samples.length === 1;
  const values = single ? samples[0].moves.map(m => m.accuracy) : samples.map(s => s.accuracy);
  const last = values.length - 1;
  const index = Math.min(last, selected ?? (single ? samples[0].moves.indexOf(samples[0].focus) : last));
  const sample = single ? samples[0] : samples[index];
  const move = single ? sample.moves[index] : sample.focus;
  const label = (i: number) => single ? moveLabel(sample.record, sample.moves[i]) : date(samples[i], bn);
  const x = (i: number) => last ? (i * 600 / last) : 300;
  const y = (i: number) => 126 - 1.16 * values[i];
  const path = values.map((_, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(i).toFixed(1)).join(" ");
  const desc = label(index) + " · " + percent(values[index]);
  return <div className="trend">
    <div className="trend-caption">
      <span>{single ? t("Accuracy by move", "প্রতি চালের নির্ভুলতা") : t("Accuracy by game", "প্রতি খেলার নির্ভুলতা")}</span>
      <span lang="en">{index + 1} / {values.length}</span>
    </div>
    <div className="trend-plot">
      <svg aria-hidden="true" viewBox="0 0 600 136" preserveAspectRatio="none">
        <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".22"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/>
        </linearGradient></defs>
        <path d="M0 10 H600 M0 68 H600 M0 126 H600" stroke="#737a68" strokeDasharray="3 6" opacity=".55"/>
        <path d={path + " V126 H0Z"} fill={"url(#" + fill + ")"}/>
        <path d={path} stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
        <path d={"M" + x(index) + " 0V126"} stroke="currentColor" strokeOpacity=".6" vectorEffect="non-scaling-stroke"/>
      </svg>
      <i aria-hidden="true" style={{ left: x(index) / 6 + "%", top: y(index) / 1.36 + "%" }}/>
      {last > 0 && <input type="range" min={0} max={last} value={index} onChange={e => select(+e.target.value)}
        aria-label={single ? t("Select reviewed move", "বিশ্লেষিত চাল বাছুন") : t("Select reviewed game", "বিশ্লেষিত খেলা বাছুন")}
        aria-valuetext={desc}/>}
    </div>
    <div className="trend-scale" aria-hidden="true"><span>{label(0)}</span>{last > 0 && <span>{label(last)}</span>}</div>
    <div className="trend-selection">
      <button type="button" disabled={index === 0} aria-label={t("Previous data point", "আগের নমুনা")} onClick={() => select(index - 1)}><ChevronLeft size={19}/></button>
      <div aria-live="polite">
        <strong>{sample.record.white} — {sample.record.black}</strong>
        <span>{date(sample, bn)} · {sample.color === "w" ? t("White", "সাদা") : t("Black", "কালো")} · <b lang="en">{percent(values[index])}</b></span>
      </div>
      <button type="button" disabled={index === last} aria-label={t("Next data point", "পরের নমুনা")} onClick={() => select(index + 1)}><ChevronRight size={19}/></button>
    </div>
    <button type="button" className="trend-jump" onClick={() => look(sample.record, move.ply)}>
      <span lang="en">{moveLabel(sample.record, move)}</span><QualityBadge grade={move}/>
      <span>{t("Review", "বিশ্লেষণ")}<ArrowUpRight size={16}/></span>
    </button>
  </div>;
}

function Moments({ rows }: { rows: ReturnType<typeof insights>["moments"] }) {
  const { t, bn } = usePreferences();
  const { look, notice } = useDesk();
  const practise = usePractisePositions();
  const [filter, set] = useState("all");
  const [limit, more] = useState(4);
  const options = [
    ["all", t("All misses", "সব ভুল")], ["blunder", t("Blunders", "বড় ভুল")],
    ["mistake", t("Mistakes", "ভুল")], ["inaccuracy", t("Inaccuracies", "অসতর্কতা")],
    ["missed-mate", t("Missed mate", "মাতের সুযোগ হারানো")], ["allows-mate", t("Allowed mate", "মাতের সুযোগ দেওয়া")]
  ];
  const matches = (m: MoveGrade, key: string) => key === "all" || m.quality === key || m.reason === key;
  const filtered = rows.filter(r => matches(r.move, filter));
  const retry = (sample: Sample, m: MoveGrade) => {
    try {
      const game = replay(sample.record.start, sample.record.moves, m.ply);
      practise(reviewedPositions([m], game.history({ verbose: true })));
    } catch { notice(t("Unable to load this position.", "এই অবস্থানটি খোলা যায়নি।")); }
  };
  if (!rows.length) return <p>{t("No inaccuracies, mistakes or blunders in this selection.", "বেছে নেওয়া চালে কোনো অসতর্কতা, ভুল বা বড় ভুল নেই।")}</p>;
  return <section className="insight-moments">
    <div className="insight-heading">
      <h3>{t("Try again", "আবার খেলুন")}</h3>
      <select value={filter} aria-label={t("Filter mistakes", "ভুলের ধরন")} onChange={e => { set(e.target.value); more(4); }}>
        {options.map(([value, label]) => {
          const count = rows.filter(r => matches(r.move, value)).length;
          return <option key={value} value={value} disabled={!count}>{label} · {count}</option>;
        })}
      </select>
    </div>
    <p>{t("Biggest losses of expected score first. Practise saves a position and starts one move earlier.", "স্কোরের সবচেয়ে বড় ক্ষতি আগে দেখানো হয়েছে। চর্চা চাপলে অবস্থানটি সেভ হবে আর এক চাল আগে থেকে খেলা শুরু হবে।")}</p>
    <ul>{filtered.slice(0, limit).map(({ sample, move }) => {
      const label = moveLabel(sample.record, move);
      return <li key={sample.record.id + "/" + move.ply}>
        <button type="button" className="moment-open" onClick={() => look(sample.record, move.ply)}>
          <span><strong lang="en">{label}</strong><QualityBadge grade={move}/><ArrowUpRight size={14}/></span>
          <small>{date(sample, bn)} · {sample.record.white} — {sample.record.black}</small>
        </button>
        <button type="button" className="desk-button" aria-label={t("Practise ", "চর্চা করুন ") + label} onClick={() => retry(sample, move)}>
          <RotateCcw size={15}/>{t("Practise", "চর্চা")}
        </button>
      </li>;
    })}</ul>
    {filtered.length > limit && <button type="button" className="slim-link" onClick={() => more(limit + 8)}>{t("Show more", "আরও দেখুন")}</button>}
  </section>;
}

export default function Insights({ games }: { games: LibraryGame[] }) {
  const { t } = usePreferences();
  const { look, navigate } = useDesk();
  const [choice, choose] = useState<Perspective>();
  const preferred = useMemo(() => defaultPerspective(games), [games]);
  const side = choice ?? preferred;
  const data = useMemo(() => insights(games, side), [games, side]);
  const { samples, accuracy, comparison } = data;
  const delta = comparison ? +(comparison.recent - comparison.previous).toFixed(1) : 0;
  const next = games.find(g => !g.report && g.moves.length && (side !== "mine" || personalSide(g)));
  return <section className="insights" aria-label={t("Review insights", "রিপোর্টের সারাংশ")}>
    <div className="desk-switch" role="group" aria-label={t("Whose moves", "কোন পক্ষের চাল")}>
      {(["mine", "w", "b"] as const).map((key, i) => <button key={key} aria-pressed={side === key}
        onClick={() => choose(key)}>{[t("My games", "আমার খেলা"), t("White", "সাদা"), t("Black", "কালো")][i]}</button>)}
    </div>
    <p>{side === "mine" ? t("Your moves in finished online and computer games.", "শেষ হওয়া অনলাইন ও কম্পিউটার গেমে আপনার চাল।") :
      t("This side across all reports, including imports and two-player games.", "ইমপোর্ট ও দুই খেলোয়াড়ের খেলা সহ সব রিপোর্টে এই পক্ষের চাল।")}</p>
    {accuracy === null ? <div className="empty-library">
      <ChartNoAxesCombined size={34}/>
      <h3>{t("No scored moves yet", "এখনও চালের স্কোর নেই")}</h3>
      <p>{t("Choose a saved game and select Review game. For an imported game, save the report and choose White or Black here.", "সেভ করা খেলা খুলে ‘খেলা বিশ্লেষণ’ চাপুন। ইমপোর্ট করা খেলার রিপোর্ট সেভ করে এখানে সাদা বা কালো বাছুন।")}</p>
      {next ? <button className="desk-button highlight" onClick={() => look(next)}>{t("Open latest game", "শেষ খেলা খুলুন")}<ArrowUpRight size={16}/></button> :
        <button className="desk-button highlight" onClick={() => navigate("analysis")}>{t("Open analysis", "বিশ্লেষণ খুলুন")}<ArrowUpRight size={16}/></button>}
      <button className="slim-link" onClick={() => look(lessonRecord(filmLessons[0]))}><Clapperboard size={16}/>{t("Try the film game", "ভিডিওর খেলাটি দেখুন")}</button>
    </div> : <>
      <header>
        <div><strong lang="en">{accuracy.toFixed(1)}<i>%</i></strong><span>{t("Move accuracy", "চালের নির্ভুলতা")}</span></div>
        <p>{samples.length} {t(samples.length === 1 ? "game" : "games", "খেলা")} · {data.decisions} {t(data.decisions === 1 ? "decision" : "decisions", "সিদ্ধান্ত")}</p>
      </header>
      {comparison && <p className="insight-change"><strong lang="en">{delta > 0 ? "+" : ""}{delta.toFixed(1)}</strong> {t("points · latest five games vs previous five", "পয়েন্ট · গত পাঁচ খেলা ও তার আগের পাঁচ খেলার তুলনা")}</p>}
      <Trend key={"trend-" + side} samples={samples}/>
      <dl className="insight-counts">
        {[[t("Mistakes", "ভুল"), data.mistakes], [t("Blunders", "বড় ভুল"), data.blunders],
          [t("Missed mate", "মাত হাতছাড়া"), data.missedMates], [t("Allowed mate", "মাতের সুযোগ দেওয়া"), data.allowedMates]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Moments key={"moments-" + side} rows={data.moments}/>
      {data.openings.length > 0 && <section className="insight-openings">
        <h3>{t("Games by opening", "ওপেনিং অনুযায়ী খেলা")}</h3>
        <p>{t("Whole-game accuracy for recognised openings. Select a row to revisit its latest game.", "চেনা ওপেনিং দিয়ে শুরু হওয়া পুরো খেলার নির্ভুলতা। সারিটি চাপলে সেই ওপেনিংয়ের সর্বশেষ খেলা খুলবে।")}</p>
        {data.openings.map(({ opening, accuracy, samples }) => {
          const latest = samples[samples.length - 1];
          return <button key={opening.eco} onClick={() => look(latest.record, opening.san.length)}>
            <small>{opening.eco}</small><span lang="en">{opening.name}</span><small>× {samples.length}</small>
            <strong lang="en">{percent(accuracy)}</strong><ArrowUpRight size={15}/>
          </button>;
        })}
      </section>}
    </>}
    <p className="insight-method">{t("Stockfish 19 · Mean accuracy per decision. Forced moves are excluded. Mate counts can overlap with mistakes and blunders. This browser keeps up to ",
      "Stockfish 19 · একমাত্র বৈধ চাল বাদ দিয়ে বাকি চালের গড় নির্ভুলতা। মাতের হিসাব ভুল বা বড় ভুলের মধ্যেও থাকতে পারে। এই ব্রাউজারে সর্বোচ্চ ")}
      {REPORT_LIMIT}{t(" complete reports, space permitting.", "টি পূর্ণ রিপোর্ট রাখা যায়, জায়গা থাকা সাপেক্ষে।")}</p>
  </section>;
}
