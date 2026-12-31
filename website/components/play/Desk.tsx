"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, BrainCircuit, ChartNoAxesCombined, Check, Gamepad2, Globe, History, House, Layers3, NotebookPen, Puzzle, Trophy, X, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { PLAY } from "@/lib/config";
import { filmLessons, lessonRecord } from "@/lib/film-lessons";
import { readStore, writeStore } from "@/lib/storage";
import { asGame, localResult, type RecordGame } from "@/lib/match";
import { Modal } from "../Common";
import { usePreferences } from "../Preferences";
import { DeskContext, defaultStyle, modes, type Mode, type ReviewState, type Style } from "./DeskContext";
import PlayGame from "./PlayGame";
import PlatformOnline from "./PlatformOnline";
import Review from "./Review";
import Practice from "./Practice";
import Library from "./Library";
import Lobby from "./Lobby";
import Variants from "./Variants";
import Tournaments from "./Tournaments";
import Studies from "./Studies";
import Training from "./Training";
import ChessMind from "./ChessMind";
import { isPagesPreview, platformApi, type PlatformSession } from "@/lib/platform";

const themes=["sage","sand","slate","ink"] as const;
const icons=[House,Gamepad2,Globe,Layers3,Puzzle,Zap,BookOpen,Trophy,NotebookPen,ChartNoAxesCombined,BrainCircuit,History];
function BoardSettings({style,edit,close}:{style:Style;edit:(s:Style)=>void;close:()=>void}){
  const {t}=usePreferences();
  const labels=[t("Sage","সেজ"),t("Sand","বালি"),t("Slate","নীল"),t("Ink","কালি")];
  return <Modal title={t("Board settings","বোর্ডের সেটিংস")} onClose={close}>
    <div className="desk-dialog">
      <div className="palettes">{themes.map((name,i)=><button type="button" key={name} className={"palette-"+name} aria-pressed={style.theme===name}
        onClick={()=>edit({...style,theme:name})}><span>{style.theme===name&&<Check size={19}/>}</span>{labels[i]}</button>)}</div>
      <fieldset className="desk-field"><legend>{t("Board experience","বোর্ডের অভিজ্ঞতা")}</legend><div className="board-experiences">
        <button type="button" aria-pressed={style.show3d} onClick={()=>edit({...style,show3d:true})}><strong>Studio 3D</strong><span>{t("The film’s sculpted set. Yours to play.","ভিডিওর ঘুঁটি। এবার আপনার চাল।")}</span></button>
        <button type="button" aria-pressed={!style.show3d} onClick={()=>edit({...style,show3d:false})}><strong>Classic 2D</strong><span>{t("A clear view of every square.","প্রতিটি ঘরের স্পষ্ট দৃশ্য।")}</span></button>
      </div></fieldset>
      <div className="desk-line"><span>{t("Coordinates","ঘরের নাম")}</span><button className="desk-toggle" role="switch" aria-label={t("Coordinates","ঘরের নাম")} aria-checked={style.coordinates} onClick={()=>edit({...style,coordinates:!style.coordinates})}><i/></button></div>
      <p>{t("Click or drag a piece to move it. For keyboard play, tab to the board and use the arrow keys. Press Enter to pick up and place, or Escape to cancel.","চাল দিতে ঘুঁটিতে ক্লিক করুন অথবা টানুন। কিবোর্ডে Tab চেপে বোর্ডে গিয়ে তীর চিহ্ন দিয়ে ঘর বাছুন। ঘুঁটি তোলা আর বসাতে Enter চাপুন, বাতিলে Escape।")}</p>
      <button className="desk-button highlight" onClick={close}>{t("Done","ঠিক আছে")}</button>
    </div>
  </Modal>;
}

function locationMode(){
  const params=new URLSearchParams(window.location.search);
  const mode=params.has("room")||params.has("watch")?"online":params.get("mode");
  return {mode:modes.includes(mode as Mode)?mode as Mode:params.has("board")?"computer" as Mode:"lobby" as Mode,n:Math.max(0,Math.trunc(Number(params.get("n")))||0)};
}

export default function Desk(){
  const {t,cue,bn}=usePreferences();
  const reduced=useReducedMotion();
  const [mode,change]=useState<Mode>("lobby");
  const [number,pick]=useState(0);
  const [style,set]=useState<Style>(defaultStyle);
  const [settings,show]=useState(false);
  const [message,notice]=useState("");
  const [study,setStudy]=useState<ReviewState>();
  const [retryPosition,selectRetry]=useState<string>();
  const [roomLocked,protect]=useState(false);
  const [accountGame,setAccountGame]=useState<string|null>(null);
  const finishedAccountGame=useRef<string|null>(null);
  const releaseFinishedGame=useCallback((id:string)=>{
    finishedAccountGame.current=id;
    setAccountGame(current=>current===id?null:current);
  },[]);
  const locked=roomLocked||!!accountGame;
  const [initialized,ready]=useState(false);
  const nav=useRef<HTMLElement>(null);
  const labels=[t("Lobby","লবি"),t("Play","খেলুন"),t("Online","অনলাইন"),t("Variants","ভ্যারিয়েন্ট"),t("Puzzles","পাজল"),t("Training","ট্রেনিং"),t("Openings","ওপেনিং"),t("Tournaments","টুর্নামেন্ট"),t("Studies","স্টাডি"),t("Analysis","বিশ্লেষণ"),"ChessMind",t("Library","লাইব্রেরি")];
  const blocked=t("Finish or resign your online game first.","আগে অনলাইন খেলা শেষ করুন বা হার মেনে নিন।");
  useEffect(()=>{
    if(isPagesPreview())return;
    let alive=true,inflight=false;
    async function check(){
      if(inflight)return;inflight=true;
      try{const session=await platformApi<PlatformSession|null>('/api/v1/me');if(alive){
        const active=session?.activeGameId??null;
        // A final server snapshot wins over an older in-flight account response.
        setAccountGame(active===finishedAccountGame.current?null:active);
      }}
      catch{ /* The independent local preview has no account service. */ }
      finally{inflight=false;}
    }
    void check();const timer=setInterval(()=>void check(),3000);
    window.addEventListener('focus',check);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',check);};
  },[]);
  useEffect(()=>{
    if(!accountGame||!initialized||mode==='online')return;
    change('online');history.replaceState({},'',PLAY+'?mode=online');notice(blocked);
  },[accountGame,initialized,mode,blocked]);
  useEffect(()=>{
    const selected=readStore<Style>("style",defaultStyle);
    if(selected&&themes.includes(selected.theme))set({theme:selected.theme,show3d:selected.show3d===true,coordinates:selected.coordinates!==false});
    const {mode,n}=locationMode();
    const replay=new URLSearchParams(window.location.search).get("replay");
    if(mode==="analysis"&&replay){
      const lesson=filmLessons.find(item=>item.slug===replay);
      if(lesson){
        const game=lessonRecord(lesson);
        setStudy({game,at:0,flip:game.side==="b",screening:true});
      }
    }
    if(new URLSearchParams(window.location.search).get("board")==="studio")set(value=>({...value,show3d:true}));
    change(mode);pick(n);ready(true);
  },[]);
  useEffect(()=>{
    function back(){
      const next=locationMode();
      if(locked&&next.mode!=="online"){history.forward();notice(blocked);return;}
      selectRetry(undefined);
      change(next.mode);pick(next.n);
    }
    window.addEventListener("popstate",back);
    return ()=>window.removeEventListener("popstate",back);
  },[locked,blocked]);
  useEffect(()=>{
    const parent=nav.current;
    if(!parent)return;
    let disposed=false;
    function reveal(){
      if(disposed||!parent)return;
      const tab=parent.querySelector<HTMLButtonElement>("button[aria-current]");
      if(!tab)return;
      const x=tab.getBoundingClientRect().left-parent.getBoundingClientRect().left;
      if(x<0||x+tab.clientWidth>parent.clientWidth)parent.scrollLeft+=x-(parent.clientWidth-tab.clientWidth)/2;
    }
    reveal();
    // Translated labels and late-loading fonts can change the scroll extent.
    // Watch every tab: an earlier label can move the active one offscreen.
    const observer=new ResizeObserver(reveal);
    observer.observe(parent);
    parent.querySelectorAll("button").forEach(tab=>observer.observe(tab));
    void document.fonts.ready.then(reveal);
    document.fonts.addEventListener("loadingdone",reveal);
    return ()=>{
      disposed=true;
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone",reveal);
    };
  },[mode,initialized,bn]);
  useEffect(()=>{
    if(!message)return;
    const id=window.setTimeout(()=>notice(""),3500);
    return ()=>clearTimeout(id);
  },[message]);
  const navigate=useCallback((dest:Mode,n=0)=>{
    if(locked&&dest!=="online"){notice(blocked);return;}
    if(dest===mode&&(n===number||(!n&&dest!=="training"&&dest!=="library")))return;
    selectRetry(undefined);
    change(dest);pick(n);cue("switch");
    const url=PLAY+"?mode="+dest+(n?"&n="+n:"");
    if(dest===mode)history.replaceState(history.state,"",url);
    else history.pushState({},"",url);
    window.scrollTo({top:0,behavior:"instant"});
  },[mode,number,cue,locked,blocked]);
  const look=(game:RecordGame,at=game.moves.length,screening:ReviewState["screening"]=false)=>{
    if(locked)return;
    try {
      if(!Number.isInteger(at)||at<0||at>game.moves.length)throw Error("Invalid position");
      const checked=localResult(asGame(game));
      navigate("analysis");
      setStudy({game:checked,at,flip:game.kind!=="local"&&game.side==="b",screening});
    } catch {notice(t("Unable to load this game.","খেলাটি খোলা যায়নি।"));}
  };
  const train=(key?:string)=>{
    if(locked)return;
    navigate("training",2);selectRetry(key);
  };
  const edit=(value:Style)=>{set(value);writeStore("style",value);cue("switch");};
  const value={mode,style,navigate,look,train,retryPosition,settings:()=>show(true),toggle3d:()=>edit({...style,show3d:!style.show3d}),notice,protect,releaseFinishedGame};
  return <DeskContext.Provider value={value}>
    <main id="main" className="play-desk">
      <div className="desk-wrap">
        <div className="desk-heading">
          <h1>{t("Play","প্লে")}<em className="em">{t("ground","গ্রাউন্ড")}</em><i>.</i></h1>
          <nav className="mode-nav" aria-label={t("Chess tools","দাবার সুবিধা")} ref={nav}>
            {modes.map((id,i)=>{
              const Icon=icons[i];
              return <button key={id} aria-current={mode===id?"page":undefined} onClick={()=>navigate(id)} type="button">
                <Icon size={16} strokeWidth={1.75}/>{labels[i]}
                {mode===id&&<motion.i layoutId="mode-nav" transition={{type:"spring",duration:reduced?0:.4,bounce:.1}}/>}
              </button>;
            })}
          </nav>
        </div>
        {!initialized?<div className="desk-skeleton" role="status">{t("Preparing the board…","বোর্ড তৈরি হচ্ছে…")}</div>:
          <motion.div className={"desk-body mode-"+mode} key={mode} initial={reduced?false:{opacity:.7,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.34,ease:[.22,.8,.2,1]}}>
            {mode==="lobby"?<Lobby/>:mode==="coach"?<ChessMind key={number} number={number} fromReview={number===1?study:undefined}/>:mode==="variants"?<Variants/>:mode==="tournaments"?<Tournaments/>:mode==="studies"?<Studies/>:mode==="training"?<Training number={number}/>:mode==="computer"?<PlayGame/>:mode==="online"?<PlatformOnline/>:mode==="analysis"?<Review initial={study} remember={setStudy}/>:
              mode==="library"?<Library showInsights={number===1}/>:<Practice kind={mode} number={number}/>}
          </motion.div>}
        <div className="desk-footer"><span>{t("For study and casual play. Keep engines off during live games.","অনুশীলন আর বন্ধুত্বপূর্ণ খেলার জন্য। লাইভ খেলায় ইঞ্জিন বন্ধ রাখুন।")}</span>
          <button onClick={()=>show(true)}>{t("Board & keyboard","বোর্ড ও কিবোর্ড")}<ArrowUpRight size={13}/></button></div>
      </div>
    </main>
    {settings&&<BoardSettings style={style} edit={edit} close={()=>show(false)}/>}
    {message&&<div className="toast desk-toast" role="status">{message}<button type="button" aria-label={t("Dismiss","বন্ধ করুন")} onClick={()=>notice("")}><X size={17}/></button></div>}
  </DeskContext.Provider>;
}
