"use client";
import { ArrowUpRight, Check, Lightbulb, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { PLAY } from "@/lib/config";
import { complete } from "@/lib/storage";
import { puzzles } from "@/lib/study";
import { Reveal } from "./Common";
import { usePreferences } from "./Preferences";
import Board from "./Board";
import { useTrainer } from "./useTrainer";

export default function Challenge(){
  const {t}=usePreferences();
  const puzzle=puzzles[0];
  const {props,done,at,help,missed,waiting,hint,reset,guided}=useTrainer(puzzle.fen,puzzle.san,false,true);
  useEffect(()=>{if(done)complete("puzzles",0,false,guided);},[done,guided]);
  const prompt=done?t(...puzzle.lesson):waiting?t("Black has only one reply…","কালোর একটাই চাল…"):
    missed?t("That lets the king escape. Try a different check.","এতে রাজা বেঁচে গেল। অন্যভাবে চেক দিন।"):
    help?(at===0?t("Move the queen from b3 to g8.","মন্ত্রীকে b3 থেকে g8-এ নিন।"):t("Bring the knight to f7.","ঘোড়াকে f7-এ নিন।")):
    at===0?t("White to play. Find a sacrifice, then finish with the knight.","সাদার চাল। একটি ঘুঁটি বিসর্জন দিয়ে ঘোড়ার চালে মাত করুন।"):t("The king has nowhere to go. Give one last check.","রাজার পালানোর পথ নেই। আর একবার চেক দিন।");
  return <section id="playground" className="challenge" aria-labelledby="challenge-heading">
    <div className="wrap">
      <div className="chapter label"><span>{t("Playground","প্লেগ্রাউন্ড")}</span><span>{t("Interactive puzzle","বোর্ডে পাজল")}</span></div>
      <div className="challenge-content">
        <div className="challenge-copy">
          <Reveal><h2 id="challenge-heading" className="section-title">{done?t("Check","কিস্তি"):t("Mate in","দুই চালে")} <em className="em">{done?t("mate.","মাত।"):t("two.","মাত।")}</em></h2></Reveal>
          <p className="puzzle-intro">{t("Your first study starts here.","প্রথম অনুশীলন এখানেই শুরু।")}</p>
          <ol className="puzzle-rail" aria-label={t("Puzzle progress","পাজলের অগ্রগতি")}>
            {[t("Find the check","চেক দিন"),t("Black replies","কালোর জবাব"),t("Finish the mate","মাত করুন")].map((label,i)=><li key={i} className={at>i?"complete":at===i?"current":""} aria-current={!done&&at===i?"step":undefined}><span aria-hidden="true">{at>i?<Check size={13}/>:"0"+(i+1)}</span>{label}</li>)}
          </ol>
          <div className="puzzle-prompt" aria-live="polite"><p>{prompt}</p></div>
        </div>
        <div className="challenge-board">
          <Board {...props} label={t("Mate in two","দুই চালে মাত")}/>
          <div className="challenge-foot label" aria-live="polite">
            <span><i className={waiting?"black":""}/>{done?t("White wins","সাদা জিতেছে"):waiting?t("Black to move","কালোর চাল"):t("White to move","সাদার চাল")}</span>
            <span lang="en">{at?puzzle.san.slice(0,at).join("   "):"01  /  02"}</span>
          </div>
        </div>
        <div className="challenge-actions">
          <div className="puzzle-controls">
            {!done?<button className="action quiet" disabled={waiting} aria-pressed={help} onClick={hint}><Lightbulb size={17}/>{help?t("Hide hint","ইঙ্গিত লুকান"):t("Get a hint","ইঙ্গিত নিন")}</button>:
              <span className="solved"><Check size={18}/>{t("Solved","সমাধান হয়েছে")}</span>}
            <button className="circle" onClick={reset} aria-label={t("Reset puzzle","পাজল আবার শুরু করুন")}><RotateCcw size={17}/></button>
          </div>
          <a className="text-link puzzle-full-link" href={PLAY+(done?"?mode=puzzles&n=2":"?mode=puzzles")}>
            {done?t("Next puzzle","পরের পাজল"):t("Open full puzzle desk","পুরো পাজল বোর্ড খুলুন")}<ArrowUpRight size={17}/></a>
        </div>
      </div>
      <div className="playground-intro"><div><span className="label">{t("Beyond this position","এই পজিশনের পরেও")}</span><h3>{t("A board for every", "শেখার প্রতিটি ধাপের")} <em className="em">{t("kind of player.","জন্য বোর্ড।")}</em></h3></div>
        <a className="action primary" href={PLAY}>{t("Enter playground","প্লেগ্রাউন্ডে যান")}<ArrowUpRight size={19}/></a></div>
      <nav className="challenge-links" aria-label={t("More ways to play","খেলার আরও উপায়")}>
        {[
          ["computer",t("Play Stockfish","স্টকফিশের সঙ্গে খেলুন"),t("Choose your strength. Take your time.","নিজের উপযোগী শক্তি বেছে খেলুন।")],
          ["online",t("Invite a friend","বন্ধুকে আমন্ত্রণ জানান"),t("Create a room and share the link.","রুম খুলে বন্ধুকে লিংক দিন।")],
          ["openings",t("Learn openings","ওপেনিং শিখুন"),t("26 opening families. Either side.","২৬টি ওপেনিং। সাদা বা কালো নিয়ে।")],
          ["analysis",t("Review a game","খেলা বিশ্লেষণ করুন"),t("Bring your PGN or set a position.","PGN আনুন বা পজিশন সাজান।")]
        ].map(([mode,title,body],i)=><a key={mode} href={PLAY+"?mode="+mode}><span className="label">0{i+1}</span><span className="mode-copy"><strong>{title}</strong><span>{body}</span></span><ArrowUpRight strokeWidth={1.5} size={21}/></a>)}
      </nav>
    </div>
  </section>;
}
