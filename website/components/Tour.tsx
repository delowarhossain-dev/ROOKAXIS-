"use client";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, ArrowRight, ArrowLeft, ChevronDown, Check, Plus, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { PLAY, withBasePath } from "@/lib/config";
import { DEFAULT_POSITION, parseMove, replay, soundFor } from "@/lib/chess";
import { lineFor, openings } from "@/lib/study";
import { Emblem, Reveal } from "./Common";
import { usePreferences } from "./Preferences";
import Board from "./Board";

const game=["e4","e5","Nf3","d6","Bc4","Bg4","Nc3","g6","Nxe5","Bxd1","Bxf7+","Ke7","Nd5#"];
const lesson=[
  ["White takes the centre.","সাদা কেন্দ্রের দখল নিল।"],
  ["Black answers in the centre.","কালোও কেন্দ্রের দখল নিল।"],
  ["Attack e5 and develop a knight.","ঘোড়া বের করে e5-এ আক্রমণ।"],
  ["The d-pawn defends e5.","d-এর বোড়ে e5 রক্ষা করছে।"],
  ["The bishop targets f7.","হাতির নিশানায় f7।"],
  ["The bishop pins the knight to the queen.","মন্ত্রীকে পিছনে রেখে ঘোড়া পিন হয়ে গেল।"],
  ["Bring a second knight into play.","আরেকটি ঘোড়া খেলায় আনুন।"],
  ["Black prepares to develop the bishop.","কালো হাতি বের করার প্রস্তুতি নিচ্ছে।"],
  ["The knight takes e5, leaving the queen exposed.","ঘোড়া e5-এর বোড়ে নিল। মন্ত্রী এখন অরক্ষিত।"],
  ["Black takes the queen. Watch f7.","কালো মন্ত্রী নিল। এবার f7 দেখুন।"],
  ["The bishop forces the king out.","হাতির চেকে রাজাকে বেরিয়ে আসতে হবে।"],
  ["The king steps onto e7. Find the finish.","রাজা e7-এ। এবার শেষ চাল খুঁজুন।"],
  ["Both knights and the bishop weave a mating net.","দুই ঘোড়া আর এক হাতিতেই কিস্তিমাত।"]
];

function Replay({opening,coach,selection}:{opening:boolean;coach:boolean;selection:{book:number;choose:(book:number)=>void}}){
  const {t,cue,bn}=usePreferences();
  const {book,choose}=selection;
  const san=opening?openings[book].san:game;
  const [at,go]=useState(opening?5:coach?9:11);
  const line=useMemo(()=>lineFor(san),[san]);
  const chess=useMemo(()=>replay(DEFAULT_POSITION,line,at),[line,at]);
  const last=at?parseMove(line[at-1]):undefined;
  function seek(point:number){
    if(point>san.length||point<0)return;
    const move=replay(DEFAULT_POSITION,line,point).history({verbose:true}).at(-1);
    cue(move?soundFor(move):"switch");go(point);
  }
  const name=opening?openings[book].name:t("Légal’s mate","লিগালের মাত");
  const words=at?lesson[at-1][Number(bn)]:t("White begins.","সাদার প্রথম চাল।");
  return <div className="preview-window">
    <div className="preview-bar">
      <span><Emblem/>{t("Rookaxis","রুকঅ্যাক্সিস")}</span>
      <span className="label">{opening?t("Opening book","ওপেনিং বই"):coach?t("Coach","কোচ"):t("Game review","খেলা পর্যালোচনা")}</span>
    </div>
    <div className="preview-middle">
      <div className="preview-board"><Board fen={chess.fen()} last={last} coordinates={false} label={name}/></div>
      <div className="preview-sheet">
        {opening?<label className="book-menu">
          <span className="label">{t("Select opening","ওপেনিং বাছুন")}</span>
          <select value={book} aria-label={t("Select opening","ওপেনিং বাছুন")} onChange={e=>{choose(+e.target.value);go(1);cue("switch");}}>
            {openings.map(({name},i)=><option key={i} value={i}>{name}</option>)}
          </select><ChevronDown size={15}/>
        </label>:<p className="label">{name}</p>}
        <div aria-live="polite" className="sample-move">
          <strong lang="en">{at?san[at-1]:"01"}</strong>
          <p>{opening?openings[book].eco+"  /  "+at+t(" of "," / ")+san.length:words}</p>
        </div>
        <div className="mini-steps">
          <div className="mini-progress" aria-hidden="true">{line.map((_,i)=><i key={i} className={i<at?"filled":""}/>)}</div>
          <div className="slide-buttons">
            <button className="circle" disabled={!at} onClick={()=>seek(at-1)} aria-label={t("Previous move","আগের চাল")}><ArrowLeft size={15}/></button>
            <button className="circle" onClick={()=>seek(at===san.length?0:at+1)}
              aria-label={at===san.length?t("Replay line","আবার দেখুন"):t("Next move","পরের চাল")}>
              {at===san.length?<RotateCcw size={15}/>:<ArrowRight size={15}/>}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function EngineTour(){
  const {t,cue}=usePreferences();
  const [show,change]=useState(0);
  const engines=[
    ["Stockfish 19",t("Compare forcing lines and check tactical ideas on your own CPU.","নিজের কম্পিউটারেই বিভিন্ন চালের পরিণতি আর কৌশল যাচাই করুন।")],
    ["Leela Chess Zero",t("Explore how a neural network weighs a position and its long-term possibilities.","নিউরাল নেটওয়ার্কের চোখে পজিশনের দীর্ঘমেয়াদি সম্ভাবনা দেখুন।")],
    ["Maia",t("Explore moves a human player might choose at different strengths.","বিভিন্ন দক্ষতার খেলোয়াড় কোন চাল বেছে নিতে পারেন, দেখুন।")]
  ];
  return <div className="preview-window engine-preview">
    <div className="preview-bar"><span><Emblem/>Rookaxis</span><span className="label">{t("Engine lab","ইঞ্জিন ল্যাব")}</span></div>
    <div className="engine-preview-body">
      <img src={withBasePath("/studio/"+["rook","king","knight"][show]+".webp")} alt="" width="1400" height="1400" loading="lazy"/>
      <div>{engines.map(([engine,body],i)=><div key={engine} className="engine-row">
        <button aria-pressed={show===i} onClick={()=>{change(i);cue("switch");}}>{engine}{show===i?<Check size={16}/>:<Plus size={15}/>}</button>
        {show===i&&<p>{body}</p>}
      </div>)}<p className="engine-preview-note">{t("Feature preview · no engine running here", "ফিচার পরিচিতি · এখানে ইঞ্জিন চলছে না")}</p></div>
    </div>
  </div>;
}

export default function Tour(){
  const {t,cue}=usePreferences();
  const [active,choose]=useState(0);
  const [book,setBook]=useState(0);
  const tabs=useRef<(HTMLButtonElement|null)[]>([]);
  const reduced=useReducedMotion();
  function select(index:number){choose(index);cue("switch");}
  function navigate(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=event.key==="ArrowRight"?(index+1)%4:event.key==="ArrowLeft"?(index+3)%4:event.key==="Home"?0:event.key==="End"?3:null;
    if(next===null)return;
    event.preventDefault();select(next);tabs.current[next]?.focus({preventScroll:true});
  }
  const parts=[
    [t("Game review","খেলা পর্যালোচনা"),t("Replay a finished game on Chess.com or Lichess. Compare your move with the engine’s alternatives and find the turning point.","Chess.com বা Lichess-এর শেষ হওয়া খেলার চালগুলো আবার দেখুন। নিজের চালের সঙ্গে ইঞ্জিনের বিকল্প মিলিয়ে খুঁজুন কোথায় খেলা ঘুরেছে।"),"analysis",t("Open analysis board","বিশ্লেষণের বোর্ড খুলুন")],
    [t("Engine lab","ইঞ্জিন ল্যাব"),t("Switch between Stockfish, Leela and Maia inside the extension. Tune search depth and the number of lines to suit your computer.","এক্সটেনশনে Stockfish, Leela আর Maia বদলে দেখুন। কম্পিউটারের ক্ষমতা অনুযায়ী কত গভীরে আর কয়টি লাইন দেখবেন বেছে নিন।"),"computer",t("Play Stockfish","স্টকফিশের সঙ্গে খেলুন")],
    [t("Opening explorer","ওপেনিং শেখা"),t("Follow the first few moves of 26 opening families. Step through a line here, then practise it from either side in the playground.","২৬টি ওপেনিংয়ের শুরুর চাল শিখুন। এখানে চালগুলো দেখে প্লেগ্রাউন্ডে সাদা বা কালো নিয়ে অনুশীলন করুন।"),"openings",t("Practise an opening","ওপেনিং অনুশীলন করুন")],
    [t("Bilingual coach","দুই ভাষায় কোচ"),t("Get the idea behind a move in English or Bangla. Try the annotated game here and use the language switch above to read it both ways.","চালের পেছনের ভাবনা জানুন বাংলা বা ইংরেজিতে। এখানে টীকা সহ খেলাটি দেখুন। উপরের ভাষার বাটনে চাপলেই ভাষা বদলাবে।"),"puzzles",t("Try a puzzle","পাজল খেলুন")]
  ];
  return <section id="features" className="light tour" aria-labelledby="tour-heading">
    <div className="wrap">
      <div className="chapter label"><span>{t("Extension tour","এক্সটেনশন পরিচিতি")}</span><span>01 — 04</span></div>
      <div className="tour-heading">
        <Reveal><h2 id="tour-heading" className="section-title">{t("Make every","প্রতিটি চাল")} <em className="em">{t("move count.","বুঝে খেলুন।")}</em></h2></Reveal>
        <p>{t("A study desk for your chess. Explore a line, question a move, take the idea back to your game.","আপনার দাবার পড়ার টেবিল। চালের পরিণতি দেখুন, ভাবনাটা বুঝুন, নিজের খেলায় কাজে লাগান।")}</p>
      </div>
      <div className="tour-tabs" role="tablist" aria-label={t("Explore extension features","এক্সটেনশনের ফিচার দেখুন")}>
        {parts.map(([name],i)=><button key={i} type="button" role="tab" id={"feature-tab-"+i}
          ref={node=>{tabs.current[i]=node;}} aria-selected={active===i} aria-controls="feature-panel" tabIndex={active===i?0:-1}
          onKeyDown={event=>navigate(event,i)} onClick={()=>select(i)}>
          <span className="label" aria-hidden="true">0{i+1}</span><span>{name}</span><ArrowUpRight size={18}/>
        </button>)}
      </div>
      <div className="tour-panels" id="feature-panel" role="tabpanel" aria-labelledby={"feature-tab-"+active} tabIndex={0}>
        <div className="tour-explanation">
          <span className="label">{t("Explore / ","দেখুন / ")}0{active+1}</span>
          <h3>{parts[active][0]}</h3>
          <p>{parts[active][1]}</p>
          <a href={PLAY+"?mode="+parts[active][2]+(active===2?"&n="+(book+1):"")} className="text-link">{parts[active][3]}<ArrowUpRight size={17}/></a>
          <div className="tour-desk-note"><span aria-hidden="true">↳</span>{active===1?t("Compare the engine profiles. Play Stockfish in the playground.","ইঞ্জিনগুলোর পরিচিতি দেখুন। প্লেগ্রাউন্ডে স্টকফিশের সঙ্গে খেলুন।"):t("Try the controls. Step through the moves.","বাটনে চাপ দিয়ে চালগুলো দেখুন।")}</div>
        </div>
        <div className="tour-stage">
          <div className="tour-graphic">
            <motion.div key={active} className="tour-shot" initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.35,ease:[.16,.84,.17,1]}}>
              {active===1?<EngineTour/>:<Replay selection={{book,choose:setBook}} opening={active===2} coach={active===3}/>}
            </motion.div>
          </div>
          <div className="tour-caption label"><span>0{active+1} / 04</span><span>{t("Interactive preview","ইন্টার‌্যাকটিভ ডেমো")}</span></div>
        </div>
      </div>
    </div>
  </section>;
}
