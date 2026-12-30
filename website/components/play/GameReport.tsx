"use client";
import { ChevronLeft, ChevronRight, CornerUpLeft, Sparkles } from "lucide-react";
import { Chess, notation, type Move } from "@/lib/chess";
import { scoreText } from "@/lib/engine";
import { qualities, qualityNames, qualitySymbols, reviewSummary, type MoveGrade } from "@/lib/review";
import { usePreferences } from "../Preferences";

export function QualityBadge({grade,compact=false}:{grade:MoveGrade;compact?:boolean}) {
  const {t}=usePreferences();
  return <span className={"quality-badge quality-"+grade.quality+(compact?" compact":"")} title={t(...qualityNames[grade.quality])}>
    <b aria-hidden="true">{qualitySymbols[grade.quality]}</b>{!compact&&t(...qualityNames[grade.quality])}
    {compact&&<span className="sr-only">{t(...qualityNames[grade.quality])}</span>}
  </span>;
}

export default function GameReport({grades,history,at,jump,running}:{grades:MoveGrade[];history:Move[];at:number;jump:(at:number)=>void;running:boolean}) {
  const {t}=usePreferences();
  if(!grades.length)return null;
  const white=reviewSummary(grades,"w"),black=reviewSummary(grades,"b");
  const selected=grades[at-1];
  const critical=grades.filter(move=>["blunder","mistake","inaccuracy","brilliant"].includes(move.quality));
  const previous=[...critical].reverse().find(move=>move.ply<at),next=critical.find(move=>move.ply>at);
  const alternative=selected&&history[at-1]?notation(new Chess(history[at-1].before),[selected.best])[0]:"";
  return <section className="game-report" aria-label={t("Game report","খেলার রিপোর্ট")}>
    <div className="report-heading"><span className="label"><Sparkles size={13}/>{t("Game report","খেলার রিপোর্ট")}</span><small>{running?t("Analysing…","বিশ্লেষণ চলছে…"):grades.length+" / "+history.length}</small></div>
    <div className="report-accuracy">{([white,black] as const).map((side,i)=><div key={i}>
      <span><i className={i?"black":"white"}/>{i?t("Black","কালো"):t("White","সাদা")}</span>
      <strong lang="en">{side.accuracy===null?"—":side.accuracy.toFixed(1)}<small>{side.accuracy===null?"":"%"}</small></strong>
      <small>{t("Move accuracy","চালের নির্ভুলতা")}</small>
    </div>)}</div>
    <div className="report-navigation"><span>{t("Key moments","গুরুত্বপূর্ণ চাল")} <small lang="en">{critical.length}</small></span>
      <button type="button" disabled={!previous} aria-label={t("Previous key moment","আগের গুরুত্বপূর্ণ চাল")} onClick={()=>previous&&jump(previous.ply)}><ChevronLeft size={18}/></button>
      <button type="button" disabled={!next} aria-label={t("Next key moment","পরের গুরুত্বপূর্ণ চাল")} onClick={()=>next&&jump(next.ply)}><ChevronRight size={18}/></button>
    </div>
    {selected?<article id="review-move" tabIndex={-1} className={"move-insight quality-"+selected.quality} key={selected.ply}>
      <div><strong lang="en">{history[at-1]?.before.split(" ")[5]}{selected.color==="w"?".":"…"} {selected.san}</strong><QualityBadge grade={selected}/></div>
      <p>{selected.reason==="sacrifice"?t("The engine’s top move offers material while preserving the position. A rare sacrifice worth studying.","ঘুঁটি উৎসর্গ করেও পজিশন ঠিক রাখছে ইঞ্জিনের সেরা চালটি। এই আত্মত্যাগটি দেখুন।"):
        selected.reason==="forced"?t("There is only one legal move in this position. It is excluded from accuracy.","এই পজিশনে কেবল একটি বৈধ চাল আছে। এটি accuracy-তে গণনা হয় না।"):
        selected.reason==="missed-mate"?t("A forced mate was available. This move lets that mating sequence go.","জোর করে মাত করার সুযোগ ছিল। এই চালে সেই সুযোগ ছেড়ে দেওয়া হয়েছে।"):
        selected.reason==="allows-mate"?t("This move allows the opponent a forced mating sequence.","এই চাল প্রতিপক্ষকে জোর করে মাত করার সুযোগ দেয়।"):
        selected.reason==="best"?t("This matches the engine’s top choice at the completed search depth.","সম্পূর্ণ হওয়া অনুসন্ধানে এটি ইঞ্জিনের প্রথম পছন্দের চাল।"):
        t("The evaluation loses ","এই চালে মূল্যায়নের স্কোর ")+selected.loss.toFixed(1)+t(" percentage points of expected score."," শতাংশ পয়েন্ট কমেছে।")}</p>
      <div className="insight-evaluation"><span lang="en">{scoreText(selected.before)} → {scoreText(selected.played)}</span><small>{t("White’s view · depth ","সাদার দিক থেকে · গভীরতা ")}{selected.depth}</small></div>
      {selected.best!==selected.uci&&<button type="button" onClick={()=>jump(selected.ply-1)}><CornerUpLeft size={14}/>{t("Explore best: ","সেরা চাল দেখুন: ")}<b lang="en">{alternative}</b></button>}
    </article>:<p className="desk-note">{t("Select a reviewed move to see why it received its label.","কেন এই label দেওয়া হয়েছে দেখতে বিশ্লেষিত একটি চাল বাছুন।")}</p>}
    <details className="report-breakdown"><summary>{t("Move breakdown","চালের শ্রেণিবিভাগ")}<span aria-hidden="true">＋</span></summary>
      <div className="breakdown-header"><span/><small>{t("White","সাদা")}</small><small>{t("Black","কালো")}</small></div>
      {qualities.map(quality=><div key={quality} className={"breakdown-row quality-"+quality}>
        <span><b aria-hidden="true">{qualitySymbols[quality]}</b>{t(...qualityNames[quality])}</span>
        {[white,black].map((side,i)=><button key={i} disabled={!side.counts[quality]} aria-label={t(...qualityNames[quality])+" · "+(i?t("Black","কালো"):t("White","সাদা"))+" · "+side.counts[quality]} onClick={()=>{
          const list=grades.filter(move=>move.quality===quality&&move.color===(i?"b":"w"));
          jump((list.find(move=>move.ply>at)||list[0]).ply);
        }}>{side.counts[quality]}</button>)}
      </div>)}
    </details>
    <details className="review-method"><summary>{t("How these labels work","এই label কীভাবে আসে")}</summary>
      <p>{t("Rookaxis analysis uses local Stockfish, with up to depth 15 and 650 ms per search. Labels can change with deeper analysis. Scores are always shown from White’s view.","Rookaxis স্থানীয় Stockfish ব্যবহার করে, প্রতি অনুসন্ধানে সর্বোচ্চ depth ১৫ ও ৬৫০ মিলিসেকেন্ড। গভীর বিশ্লেষণে label বদলাতে পারে। স্কোর সবসময় সাদার দিক থেকে দেখানো হয়।")}</p>
      <p>{t("Expected score = (1 + tanh(cp / 500)) / 2, from the mover’s view. Loss ≤2 percentage points: Excellent; ≤5: Good; ≤10: Inaccuracy; ≤20: Mistake; above 20: Blunder. Best matches the engine’s first choice. Missing or allowing forced mate overrides these thresholds.","চালদাতার দিক থেকে expected score = (1 + tanh(cp / 500)) / 2। ক্ষতি ≤২ শতাংশ পয়েন্ট: Excellent; ≤৫: Good; ≤১০: Inaccuracy; ≤২০: Mistake; এর বেশি: Blunder। ইঞ্জিনের প্রথম পছন্দ Best। জোর করে মাত করার সুযোগ হারালে বা প্রতিপক্ষকে দিলে নিয়ম আলাদা।")}</p>
      <p>{t("Brilliant is our conservative heuristic: a top non-pawn move offers at least 2 material points after immediate recaptures, keeps at least 45% expected score and beats the next candidate by 5 points, with both lines at depth 12 or higher. Forced moves never receive Brilliant. This is not Chess.com’s classification system.","Brilliant আমাদের নিজস্ব নিয়ম: সেরা non-pawn চালটি তাৎক্ষণিক পুনর্দখলের পরও অন্তত ২ material point উৎসর্গ করে, expected score অন্তত ৪৫% রাখে এবং পরের বিকল্পের চেয়ে অন্তত ৫ পয়েন্ট ভালো হয়; দুই লাইনের depth অন্তত ১২। একমাত্র বৈধ চাল Brilliant হয় না। এটি Chess.com-এর শ্রেণিবিভাগ পদ্ধতি নয়।")}</p>
      <p>{t("Move accuracy is the mean of 100 × exp(−loss / 25), excluding forced moves. It is a study metric, not an Elo rating or a calibrated win probability.","চালের accuracy হলো 100 × exp(−loss / 25)-এর গড়; একমাত্র বৈধ চাল বাদ যায়। এটি অনুশীলনের মাপকাঠি, Elo rating বা জয়ের নিশ্চিত সম্ভাবনা নয়।")}</p>
    </details>
  </section>;
}
