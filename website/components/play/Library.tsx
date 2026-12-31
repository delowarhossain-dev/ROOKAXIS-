"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, ChartNoAxesCombined, Check, Clapperboard, Download, Puzzle, Search, Trash2, Trophy } from "lucide-react";
import { FINISH_TRAINING } from "@/lib/finish-practice";
import { replay } from "@/lib/chess";
import type { RecordGame } from "@/lib/match";
import type { LibraryGame } from "@/lib/saved-review";
import Insights from "./Insights";
import "./insights.css";
import { progress, readLibrary, removeGame, streak, type Progress } from "@/lib/storage";
import { openings, puzzles } from "@/lib/study";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Confirmation, download, Tool, useResult } from "./controls";
import Board from "../Board";

function Entry({record,remove}:{record:LibraryGame;remove:(item:RecordGame)=>void}){
  const {t,bn}=usePreferences();
  const {look}=useDesk();
  const describe=useResult();
  const game=useMemo(()=>{try{return replay(record.start,record.moves);}catch{return null;}},[record]);
  const date=new Date(record.date);
  const labels={bot:t("Computer","কম্পিউটার"),online:t("Online","অনলাইন"),local:t("Two players","দুই খেলোয়াড়"),study:t("Analysis","বিশ্লেষণ")};
  return <li>
    <div className="archive-open" role="group">
      <button type="button" className="open-record" aria-label={t("Analyse ","বিশ্লেষণ ")+record.white+" — "+record.black} disabled={!game} onClick={()=>look(record)}/>
      {game&&<div className="archive-position" aria-hidden="true" inert><Board fen={game.fen()} coordinates={false}/></div>}
      <div className="archive-description">
        <small>{labels[record.kind]}　·　{Number.isFinite(date.valueOf())?date.toLocaleDateString(bn?"bn-BD":"en-GB",{day:"numeric",month:"short",year:"numeric"}):"—"}</small>
        <h3>{game?record.white+" — "+record.black:t("Unavailable game","খেলাটি পাওয়া যায়নি")}</h3>
        <span>{record.ended?describe(record.ended).description+"　"+describe(record.ended).score:record.moves.length?t("Study","অনুশীলন"):t("Position","পজিশন")}　·　{Math.ceil(record.moves.length/2)} {t(record.moves.length>0&&record.moves.length<=2?"move":"moves","চাল")}</span>
        {game&&record.report&&<span className="has-report"><Check size={14}/>{t("Saved report","রিপোর্ট রাখা হয়েছে")}</span>}
      </div>
    </div>
    <div className="archive-buttons">
      {game && record.ended?.reason === "mate" && game.isCheckmate() && record.moves.length > 0 &&
        <Tool label={t("Find the finish","শেষ চাল খুঁজুন")} action={()=>look(record,record.moves.length-1,"finish")}><Puzzle size={16}/></Tool>}
      {game&&record.moves.length>0&&<Tool label={t("Watch game film","খেলার ভিডিও দেখুন")} action={()=>look(record,0,true)}><Clapperboard size={16}/></Tool>}
      <Tool label={t("Download PGN","PGN ডাউনলোড")} disabled={!game} action={()=>download(record)}><Download size={16}/></Tool>
      <Tool label={t("Delete game","খেলা মুছুন")} action={()=>remove(record)}><Trash2 size={16}/></Tool>
    </div>
  </li>;
}
export default function Library({showInsights}:{showInsights:boolean}){
  const {t,cue}=usePreferences();
  const {navigate,notice}=useDesk();
  const [games,change]=useState<LibraryGame[]>(readLibrary);
  const [stats,update]=useState<Progress>(progress);
  const [query,search]=useState("");
  const [filter,set]=useState("all");
  const [selected,select]=useState<RecordGame|null>(null);
  const [limit,more]=useState(8);
  useEffect(()=>{
    const refresh=()=>{change(readLibrary());update(progress());};
    window.addEventListener("storage",refresh);
    return ()=>window.removeEventListener("storage",refresh);
  },[]);
  const results=games.filter(g=>(filter==="all"||filter===g.kind||(filter==="reviewed"&&g.report))&&(g.white+" "+g.black).toLowerCase().includes(query.toLowerCase().trim()));
  const mine=games.filter(g=>g.side&&g.ended&&g.kind!=="local"&&g.kind!=="study");
  const wins=mine.filter(g=>g.ended?.winner===g.side).length;
  const draws=mine.filter(g=>!g.ended?.winner).length;
  const days=streak(stats.days);
  return <div className="library-page">
    <aside>
      <h2>{t("Your practice","আপনার অনুশীলন")}<em>.</em></h2>
      <p className="desk-note">{t("Progress and the last 100 saved games stay in this browser.","অগ্রগতি আর সংরক্ষিত শেষ ১০০টি খেলা এই ব্রাউজারেই থাকে।")}</p>
      <div className="metric-group">
        <div><span>{t("Day streak","টানা দিন")}</span><strong>{days}</strong></div>
        <button onClick={()=>navigate("puzzles")}><span>{t("Puzzles solved","পাজল সমাধান")}</span><strong>{stats.puzzles.length} / {puzzles.length}</strong><ArrowUpRight size={16}/></button>
        <div><span>{t("Solved unaided","সাহায্য ছাড়া")}</span><strong>{stats.perfect.length}</strong></div>
        <button onClick={()=>navigate("openings")}><span>{t("Opening drills","ওপেনিং অনুশীলন")}</span><strong>{stats.openings.length} / {openings.length*2}</strong><ArrowUpRight size={16}/></button>
        <button onClick={()=>navigate("training",FINISH_TRAINING)}><span>{t("My finishes","নিজের খেলার মাত")}</span><Puzzle size={17}/><ArrowUpRight size={16}/></button>
      </div>
      <div className="stats-heading"><Trophy size={18}/>{t("Online & computer","অনলাইন ও কম্পিউটার")}</div>
      <div className="scorecard">
        {[[t("Wins","জয়"),wins],[t("Draws","ড্র"),draws],[t("Losses","হার"),mine.length-wins-draws]].map(([label,score])=><div key={label}><strong>{score}</strong><small>{label}</small></div>)}
      </div>
    </aside>
    <div className="game-library">
      <div className="archive-tabs" role="group" aria-label={t("Library views","লাইব্রেরির বিভাগ")}>
        <button type="button" aria-pressed={!showInsights} onClick={()=>navigate("library")}><BookOpen size={17}/>{t("Saved games","সেভ করা খেলা")}<small>{games.length}</small></button>
        <button type="button" aria-pressed={showInsights} onClick={()=>navigate("library",1)}><ChartNoAxesCombined size={17}/>{t("Insights","পরিসংখ্যান")}</button>
      </div>
      {showInsights?<Insights games={games}/>:<>
      <div className="archive-filter">
        <label className="desk-search"><Search size={16}/><input type="search" placeholder={t("Search players","খেলোয়াড় খুঁজুন")} value={query} onChange={e=>{search(e.target.value);more(8);}}/></label>
        <select aria-label={t("Game type","খেলার ধরন")} value={filter} onChange={e=>{set(e.target.value);more(8);}}>
          <option value="all">{t("All games","সব খেলা")}</option><option value="reviewed">{t("Reviewed","বিশ্লেষিত")}</option><option value="bot">{t("Computer","কম্পিউটার")}</option>
          <option value="online">{t("Online","অনলাইন")}</option><option value="local">{t("Two players","দুই খেলোয়াড়")}</option>
          <option value="study">{t("Analysis","বিশ্লেষণ")}</option>
        </select>
      </div>
      {results.length?<><ul className="archive-list">{results.slice(0,limit).map(g=><Entry key={g.id} record={g} remove={select}/>)}</ul>
        {limit<results.length&&<button className="desk-button" onClick={()=>more(limit+8)}>{t("Load more","আরও দেখুন")}</button>}</>:
        <div className="empty-library">
          <BookOpen size={35} strokeWidth={1.4}/><h3>{games.length?t("No matching games","কোনো খেলা মেলেনি"):t("No games yet","এখনও খেলা হয়নি")}</h3>
          {!games.length&&<><p>{t("Finish a game to see it here, or import a PGN in Analysis and press Save.","একটি খেলা শেষ করুন অথবা বিশ্লেষণে PGN এনে রাখুন বাটন চাপুন।")}</p>
            <button className="desk-button highlight" onClick={()=>navigate("computer")}>{t("Play a game","খেলুন")}<ArrowUpRight size={17}/></button></>}
        </div>}
      </>}
    </div>
    {selected&&<Confirmation title={t("Delete this game?","খেলাটি মুছবেন?")} body={t("This removes the game and its report from this browser. Saved practice positions stay in Training.","এই ব্রাউজার থেকে খেলা ও রিপোর্ট মুছে যাবে। চর্চার জন্য রাখা অবস্থানগুলো ট্রেনিংয়ে থাকবে।")}
      close={()=>select(null)} yes={t("Delete","মুছুন")} accept={()=>{
        if(removeGame(selected.id)){cue("switch");change(readLibrary());}
        else notice(t("Unable to change saved games.","সংরক্ষিত খেলা বদলানো যায়নি।"));
        select(null);
      }}/>}
  </div>;
}
