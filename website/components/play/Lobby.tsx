"use client";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, ChartNoAxesCombined, Crosshair, Flame, Gamepad2, Globe, Layers3, NotebookPen, Puzzle, Trophy, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { dailyIndex, puzzles } from "@/lib/study";
import { filmOrder, films } from "@/lib/films";
import { useFilmProgress } from "../useFilmProgress";
import { CalendarClock, Clapperboard } from "lucide-react";
import { readRetries } from "@/lib/retries";
import { progress, readArchive, streak, type Progress } from "@/lib/storage";
import type { RecordGame } from "@/lib/match";
import Board from "../Board";
import { usePreferences } from "../Preferences";
import { useDesk, type Mode } from "./DeskContext";
import "./platform.css";

export default function Lobby(){
  const {t}=usePreferences(),{navigate,style,look}=useDesk();
  const reduced=useReducedMotion();
  const solved=useFilmProgress();
  const nextStudy=filmOrder.find(id=>!solved.includes(id));
  const totalFilms=filmOrder.length;
  const bnNumber=(n:number)=>n.toLocaleString("bn-BD");
  const [stats,set]=useState<Progress>({puzzles:[],perfect:[],openings:[],days:[]}),[games,setGames]=useState<RecordGame[]>([]),[daily,today]=useState(1);
  const [due,setDue]=useState(0);
  useEffect(()=>{
    set(progress());setGames(readArchive());today(dailyIndex());
    const items=readRetries();
    const update=()=>setDue(items.filter(item=>item.due<=Date.now()).length);
    update();
    if(items.length){
      const timer=setInterval(update,30000);
      return ()=>clearInterval(timer);
    }
  },[]);
  const destinations:{mode:Mode;number:string;title:[string,string];text:[string,string];icon:typeof Gamepad2}[]=[
    {mode:"computer",number:"01",title:["Sit down. Play.","বসুন। খেলুন।"],text:["Five Stockfish strengths, six clocks and a friend across the board.","পাঁচ শক্তির Stockfish, ছয় ঘড়ি আর বোর্ডের ওপারে বন্ধু।"],icon:Gamepad2},
    {mode:"online",number:"02",title:["Across the wire.","দূর থেকেও এক বোর্ডে।"],text:["Invite a friend, find a casual opponent or watch a shared game.","বন্ধুকে ডাকুন, সঙ্গী খুঁজুন অথবা শেয়ার করা খেলা দেখুন।"],icon:Globe},
    {mode:"variants",number:"03",title:["Bend the rules.","বদলে যাক নিয়ম।"],text:["Chess960, Crazyhouse, Atomic and five more ways to play.","Chess960, Crazyhouse, Atomic ও আরও পাঁচ রকম খেলা।"],icon:Layers3}
  ];
  const tools:{mode:Mode;n?:number;title:[string,string];text:[string,string];icon:typeof Puzzle}[]=[
    {mode:"training",n:films[nextStudy??filmOrder[0]].lesson,title:["Film studies","ভিডিওর পাঠ"],text:!solved.length
      ? [`Take over the board in ${totalFilms} short chess films.`,`${bnNumber(totalFilms)}টি দাবার গল্পের শেষ চালগুলো নিজেই খেলুন।`]
      : nextStudy
      ? [`${solved.length} of ${totalFilms} solved. Next up, ${films[nextStudy].title[0]}.`,`${bnNumber(totalFilms)}টির মধ্যে ${bnNumber(solved.length)}টির সমাধান করেছেন। পরের পাঠ ‘${films[nextStudy].title[1]}’।`]
      : ["You solved every film. Play the series again.","সব ভিডিওর সমাধান করেছেন। আবার শুরু করুন।"],icon:Clapperboard},
    {mode:"training",n:2,title:["My mistakes","নিজের ভুল"],text:due?[`${due} due now. Find a better move in your own games.`,`এখন ${due}টি অবস্থানে নিজের খেলার আরও ভালো চাল খুঁজুন।`]:["Save positions from a game review and practise them again.","গেম রিভিউ থেকে অবস্থান সেভ করে আবার অনুশীলন করুন।"],icon:CalendarClock},
    {mode:"coach",title:["Think with ChessMind","ChessMind-এর সঙ্গে ভাবুন"],text:["Private study, verified explanations and our own experimental move model.","ব্যক্তিগত স্টাডি, যাচাই করা ব্যাখ্যা আর আমাদের পরীক্ষামূলক চালের model।"],icon:BrainCircuit},
    {mode:"puzzles",title:["Daily tactics","প্রতিদিনের ট্যাকটিক্স"],text:["Find the forcing idea. Learn why it works.","জোরালো চাল খুঁজুন। কাজ করার কারণ শিখুন।"],icon:Puzzle},
    {mode:"training",title:["Training room","ট্রেনিং রুম"],text:["Timed tactics, three lives, and board vision drills.","সময়ের পাজল, তিন সুযোগ ও ঘর চেনার চর্চা।"],icon:Zap},
    {mode:"openings",title:["Opening repertoire","ওপেনিং ভাণ্ডার"],text:["26 lines. Both sides. Recall every move.","২৬ লাইন। দুই পক্ষ। প্রতিটি চাল মনে রাখুন।"],icon:BookOpen},
    {mode:"analysis",title:["Understand the game","খেলা বুঝুন"],text:["Stockfish lines, move grades, accuracy and key moments.","Stockfish লাইন, চালের মান, নির্ভুলতা ও গুরুত্বপূর্ণ মুহূর্ত।"],icon:ChartNoAxesCombined},
    {mode:"studies",title:["Your chess notebook","আপনার দাবার খাতা"],text:["Chapters, branches, comments and a position editor.","অধ্যায়, শাখা, মন্তব্য আর অবস্থান সম্পাদক।"],icon:NotebookPen},
    {mode:"tournaments",title:["Bring the club together","ক্লাবের সবাই একসঙ্গে"],text:["Run a local Swiss or round robin event with real standings.","সুইস বা রাউন্ড রবিন আসর ও আসল পয়েন্ট তালিকা।"],icon:Trophy}
  ];
  return <div className="platform-page platform-lobby">
    <section className="lobby-hero"><div className="lobby-intro"><span className="label"><i/>{t("A place to think. A place to play.","ভাবনার জায়গা। খেলার জায়গা।")}</span><h2>{t("A whole world.","একটা পুরো জগৎ।")}<br/><em className="em">{t("Sixty-four","চৌষট্টি")}</em><br/>{t("squares.","ঘরে।")}</h2><p>{t("The next game, the unexpected idea, the move you finally understand. Make yourself at home.","পরের খেলা, অপ্রত্যাশিত ভাবনা, অবশেষে বুঝে ফেলা সেই চাল। এখানেই গড়ে উঠুক আপনার দাবার জগৎ।")}</p><div className="desk-pair"><button className="desk-button highlight" onClick={()=>navigate("computer")}>{t("Play chess","দাবা খেলুন")}<ArrowRight size={18}/></button><button className="desk-button" onClick={()=>navigate("online")}>{t("Invite a friend","বন্ধুকে ডাকুন")}<Globe size={17}/></button></div><span className="lobby-signature">ROOKAXIS <span>/</span> {t("Your move, in every dimension.","প্রতিটি মাত্রায় আপনার চাল।")}</span></div>
      <div className="lobby-board"><Board fen={puzzles[0].fen} disabled {...style} show3d={style.show3d} label={t("Studio board preview","স্টুডিও বোর্ড প্রিভিউ")}/><div className="lobby-board-caption"><span className="label">{t("A queen offered. A knight remembered.","মন্ত্রীর ত্যাগ। ঘোড়ার অমর চাল।")}</span><button onClick={()=>navigate("puzzles",1)}>{t("Solve this position","অবস্থানটি মেলান")}<ArrowUpRight size={15}/></button></div></div>
    </section>
    <div className="lobby-stats" aria-label={t("Your local activity","আপনার লোকাল কার্যকলাপ")}><div><Flame size={19}/><strong>{streak(stats.days)}</strong><span>{t("day streak","দিনের ধারা")}</span></div><div><Puzzle size={18}/><strong>{stats.puzzles.length} / {puzzles.length}</strong><span>{t("puzzles solved","পাজল সমাধান")}</span></div><div><BookOpen size={18}/><strong>{stats.openings.length}</strong><span>{t("opening lines learned","ওপেনিং শেখা")}</span></div><button onClick={()=>navigate("library")}><strong>{games.length}</strong><span>{t("saved games","সেভ করা খেলা")}</span><ArrowUpRight size={17}/></button></div>
    <section className="lobby-play"><div className="lobby-section-head"><span className="label">{t("01 / Find your game","০১ / আপনার খেলা বাছুন")}</span><span>{t("All roads lead to the board.","সব পথ বোর্ডেই মেশে।")}</span></div><div className="lobby-play-grid">{destinations.map(({mode,number,title,text,icon:Icon},i)=><motion.button key={mode} onClick={()=>navigate(mode)} initial={reduced?false:{opacity:0,y:12}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:reduced?0:.45,delay:reduced?0:i*.06}}><div><span>{number}</span><Icon size={30} strokeWidth={1.1}/></div><h3>{t(...title)}</h3><p>{t(...text)}</p><ArrowUpRight className="lobby-card-arrow" size={23}/></motion.button>)}</div></section>
    <section className="lobby-daily"><div><span className="label">{t("Today’s small obsession","আজকের ছোট্ট নেশা")}</span><h3>{t(...puzzles[daily].theme)}<i>.</i></h3><p>{t("One position. One idea worth finding.","একটি অবস্থান। খুঁজে পাওয়ার মতো একটি ভাবনা।")}</p></div><button className="desk-button highlight" onClick={()=>navigate("puzzles",daily+1)}>{t("Solve today’s puzzle","আজকের পাজল মেলান")}<ArrowRight size={18}/></button></section>
    <section><div className="lobby-section-head"><span className="label">{t("02 / Build your chess life","০২ / আপনার দাবার জগৎ গড়ুন")}</span><Crosshair size={18}/></div><div className="lobby-tool-grid">{tools.map(({mode,n=0,title,text,icon:Icon})=><button key={mode+n} onClick={()=>navigate(mode,n)}><Icon size={26} strokeWidth={1.25}/><div><h3>{t(...title)}</h3><p>{t(...text)}</p></div><ArrowUpRight size={18}/></button>)}</div></section>
    {games.length>0&&<section className="lobby-recent"><div className="lobby-section-head"><span className="label">{t("03 / Back to the board","০৩ / আবার বোর্ডে")}</span><button className="slim-link" onClick={()=>navigate("library")}>{t("Your library","আপনার লাইব্রেরি")} ↗</button></div>{games.slice(0,3).map(game=><button key={game.id} onClick={()=>look(game)}><span>{game.white} <small>vs</small> {game.black}</span><strong>{game.ended?game.ended.winner==="w"?"1–0":game.ended.winner==="b"?"0–1":"½–½":"*"}</strong><span>{t("Review game","খেলা বিশ্লেষণ")}<ArrowUpRight size={16}/></span></button>)}</section>}
    <p className="platform-fineprint">{t("Your activity, studies and event files are saved in this browser. Online rooms are casual guest games. Rookaxis is an independent chess platform.","আপনার কার্যকলাপ, স্টাডি ও ইভেন্ট এই ব্রাউজারে সেভ হয়। অনলাইন রুমে অতিথি হিসেবে বন্ধুত্বপূর্ণ খেলা হয়। Rookaxis একটি স্বতন্ত্র দাবার প্ল্যাটফর্ম।")}</p>
  </div>;
}
