"use client";
import { useEffect,useMemo,useRef,useState } from "react";
import { ArrowDownToLine,ArrowRight,BookOpen,BrainCircuit,ChevronDown,Clapperboard,Database,FlaskConical,LoaderCircle,RotateCcw,ShieldCheck,Trash2,Undo2,X } from "lucide-react";
import { motion,useReducedMotion } from "motion/react";
import { DEFAULT_POSITION,importGame,replay,soundFor,type PlayMove } from "@/lib/chess";
import { withBasePath } from "@/lib/config";
import { saveText } from "@/lib/download";
import { readArchive } from "@/lib/storage";
import type { RecordGame } from "@/lib/match";
import Board from "../Board";
import { usePreferences } from "../Preferences";
import { useDesk,type ReviewState } from "./DeskContext";
import { Frame,Tool,Travel } from "./controls";
import { useEngine } from "./useEngine";
import { deviceStudy, previewLine, usesDeviceStudy, type Answer, type Intent, type Line } from "@/lib/chessmind";
import { describeStep } from "@/scripts/chessmind/knowledge.mjs";
import { filmLessons, lessonStart, studyRecord } from "@/lib/film-lessons";
import { platformApi,type PlatformSession } from "@/lib/platform";
import { apiError } from "@/lib/api-error";
import ResearchModel,{type ResearchCard,type CoachStatus} from "./ResearchModel";
import "./chessmind.css";

type Receipt={id:string;positions:number;createdAt:number};
type Status={engine:{name:string;available:boolean};policy:ResearchCard|null;candidate?:ResearchCard|null;coach?:CoachStatus;identity?:string;knowledge:{count:number;version:string}};
const customEndpoint=process.env.NEXT_PUBLIC_CHESSMIND_URL?.trim();
const endpoint=(customEndpoint||withBasePath("/api/chessmind")).replace(/\/$/,"");
async function api<T>(path:string,options:RequestInit={},retried=false):Promise<T>{
  const response=await fetch(endpoint+path,{credentials:"include",cache:"no-store",...options,headers:{"Content-Type":"application/json",...options.headers}});
  if(response.status===401&&path==='/session'&&!retried&&new URL(endpoint,location.origin).origin===location.origin){
    await platformApi('/api/auth/sign-in/anonymous',{});return api<T>(path,options,true);
  }
  if(!(response.headers.get("content-type")||"").includes("application/json"))throw Error("The study service is temporarily unavailable. Please reconnect in a moment.");
  const value=await response.json();if(!response.ok)throw Error(apiError(value,"The study service is unavailable."));return value as T;
}
const percent=(value:number)=>(value*100).toFixed(1)+"%";
const score=(line:Line)=>line.mate!=null?(line.mate<0?"−":"")+"M"+Math.abs(line.mate):(line.cp>=0?"+":"−")+(Math.abs(line.cp)/100).toFixed(2);
function pause(signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted){reject(new DOMException("Stopped","AbortError"));return;}
    const abort=()=>{clearTimeout(timeout);reject(new DOMException("Stopped","AbortError"));};
    const timeout=window.setTimeout(()=>{signal.removeEventListener("abort",abort);resolve();},350);
    signal.addEventListener("abort",abort,{once:true});
  });
}

export default function ChessMind({number,fromReview}:{number:number;fromReview?:ReviewState}){
  const {t,bn,cue}=usePreferences(),{style,navigate,notice,look}=useDesk(),reduced=useReducedMotion();
  const device = typeof window !== "undefined" && usesDeviceStudy(window.location.hostname, customEndpoint);
  const engine = useEngine();
  const film = filmLessons[number - 3];
  const base = useMemo(() => film ? lessonStart(film) : fromReview?.game.start ?? DEFAULT_POSITION,[film,fromReview]);
  const [preview, setPreview] = useState<{index:number;at:number}|null>(null);
  const [depth, setDepth] = useState(0);
  const stage = useRef<HTMLDivElement>(null), reading = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement|null>(null);
  const steps = useRef<HTMLDivElement>(null);
  const [tab,setTab]=useState<"study"|"model"|"data">("study");
  const [start,setStart]=useState(base),[moves,setMoves]=useState<string[]>(()=>fromReview?.game.moves.slice(0,fromReview.at)??[]),[flip,setFlip]=useState(fromReview?.flip??(base.split(" ")[1]==="b")),[input,setInput]=useState("");
  const [status,setStatus]=useState<Status|null>(null),[connected,setConnected]=useState(false),[error,setError]=useState("");
  const [answer,setAnswer]=useState<Answer|null>(null),[working,setWorking]=useState(false),[phase,setPhase]=useState("");
  const [consent,setConsent]=useState(false),[rights,setRights]=useState(false),[receipts,setReceipts]=useState<Receipt[]>([]),[pgn,setPgn]=useState("");
  const [busy,setBusy]=useState(false),[archive,setArchive]=useState<RecordGame[]>([]);
  const run=useRef<AbortController|null>(null),job=useRef<string|null>(null),generation=useRef(0);
  const game=useMemo(()=>replay(start,moves),[start,moves]),fen=game.fen(),history=game.history({verbose:true}),last=history.at(-1);
  const fenRef=useRef(fen);fenRef.current=fen;
  const locale=bn?"bn":"en",localeRef=useRef(locale);localeRef.current=locale;
  async function refresh(){
    if(device)return;
    try{
      const service=await api<Status>("/status");
      if(service.identity==='account'&&new URL(endpoint,location.origin).origin===location.origin){
        const account=await platformApi<PlatformSession|null>('/api/v1/me');
        if(!account)await platformApi('/api/auth/sign-in/anonymous',{});
      }
      const session=await api<{consent:boolean}>("/session",{method:"POST",body:"{}"});
      setStatus(service);setConsent(session.consent);setConnected(true);setError("");
      const data=await api<{items:Receipt[]}>("/contributions");setReceipts(data.items);
    }catch(error){setConnected(false);setError((error as Error).message);}
  }
  useEffect(()=>{void refresh();setArchive(readArchive());return ()=>{generation.current++;run.current?.abort();if(job.current)void api("/jobs/"+job.current,{method:"DELETE"}).catch(()=>{});};},[]);
  function stop(){
    generation.current++;run.current?.abort();run.current=null;setWorking(false);setPhase("");
    if(job.current){void api("/jobs/"+job.current,{method:"DELETE"}).catch(()=>{});job.current=null;}
  }
  useEffect(()=>{stop();setAnswer(null);setPreview(null);},[game,locale]); // A result must always match its board and language.
  const play:PlayMove=(from,to,promotion)=>{
    try{const copy=replay(start,moves),move=copy.move({from,to,promotion});setMoves([...moves,move.lan]);cue(soundFor(move));}catch{}
  };
  function load(text:string){
    try{const imported=importGame(text);setStart(imported.start);setMoves(imported.moves);setInput("");setError("");cue("switch");revealBoard();}catch{setError(t("Enter one valid standard FEN or PGN game.","একটি বৈধ স্ট্যান্ডার্ড FEN বা PGN খেলা দিন।"));}
  }
  async function analyze(intent:Intent){
    stop();setAnswer(null);setPreview(null);setDepth(0);setError("");setWorking(true);setPhase(device?"running":"queued");
    const token=++generation.current,controller=new AbortController();run.current=controller;
    const target=fen,language=locale;
    function present(result:Answer){
      if(token!==generation.current||fenRef.current!==target||localeRef.current!==language)return;
      if(result.fen!==target)throw Error(t("The analysis belongs to another position.","এই বিশ্লেষণটি অন্য অবস্থানের।"));
      setAnswer(result);
      cue("success");
      requestAnimationFrame(()=>{
        if(token!==generation.current)return;
        const wide = window.matchMedia("(min-width: 821px)").matches;
        const node = wide ? stage.current : reading.current;
        if (node && (wide || node.getBoundingClientRect().top > window.innerHeight*.57)) {
          node.scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"});
        }
      });
    }
    try{
      if(device){
        if(!engine.current)throw Error("Engine unavailable");
        const result=await deviceStudy(game,engine.current,language,intent,controller.signal,
          value=>{if(token===generation.current)setDepth(value);});
        present(result);
        return;
      }
      const pending=await api<{id:string;status:string}>("/analyze",{method:"POST",body:JSON.stringify({fen:target,locale:language,intent}),signal:controller.signal});
      if(token!==generation.current){void api("/jobs/"+pending.id,{method:"DELETE"}).catch(()=>{});return;}
      job.current=pending.id;
      for(let attempt=0;attempt<100;attempt++){
        const result=await api<{status:string;result?:Answer;error?:string}>("/jobs/"+pending.id,{signal:controller.signal});
        if(token!==generation.current||fenRef.current!==target||localeRef.current!==language)return;
        setPhase(result.status);
        if(result.status==="failed")throw Error(result.error||"Analysis failed.");
        if(result.status==="completed"&&result.result){job.current=null;present(result.result);return;}
        await pause(controller.signal);
      }
      throw Error(t("Analysis took too long. Try again.","বিশ্লেষণে সময় বেশি লাগছে। আবার চেষ্টা করুন।"));
    }catch(error){if(token===generation.current&&(error as Error).name!=="AbortError")setError(device?
      t("Could not analyse this position. Check the position and the engine download, then retry.","এই অবস্থান বিশ্লেষণ করা যায়নি। অবস্থান আর ইঞ্জিন ডাউনলোড দেখে আবার চেষ্টা করুন।"):(error as Error).message);}
    finally{if(token===generation.current){setWorking(false);setPhase("");}}
  }
  async function changeConsent(enabled:boolean){
    setBusy(true);try{const result=await api<{consent:boolean}>("/consent",{method:"POST",body:JSON.stringify({enabled})});setConsent(result.consent);if(!enabled){setReceipts([]);setRights(false);}setStatus(await api<Status>("/status"));setError("");}catch(error){setError((error as Error).message);}finally{setBusy(false);}
  }
  async function contribute(){
    if(!rights||!consent)return;
    setBusy(true);try{
      await api("/contributions",{method:"POST",body:JSON.stringify({pgn,rights:true,license:"user-authorized",consent:true})});
      const data=await api<{items:Receipt[]}>("/contributions");setReceipts(data.items);setPgn("");setRights(false);setError("");notice(t("Your legal main line was added with your permission.","আপনার অনুমতিতে বৈধ চালের লাইন যোগ হয়েছে।"));
    }catch(error){setError((error as Error).message);}finally{setBusy(false);}
  }
  async function remove(id:string){setBusy(true);try{await api("/contributions/"+encodeURIComponent(id),{method:"DELETE"});setReceipts(value=>value.filter(row=>row.id!==id));setStatus(await api<Status>("/status"));}catch(error){setError((error as Error).message);}finally{setBusy(false);}}
  const card=status?.candidate??status?.policy??null;
  const activeAnswer=answer?.fen===fen?answer:null;
  const paths=useMemo(()=>activeAnswer?.engine.lines.map(line=>previewLine(fen,line))??[],[activeAnswer,fen]);
  const path=preview && paths[preview.index];
  const ply=path && preview ? path[preview.at-1] : undefined;
  const shown=ply?.after??fen;
  const canStudy=device||connected;
  const currentSource=film && start===base ? film : undefined;
  useEffect(()=>{
    const item=steps.current?.querySelector<HTMLElement>('[aria-current="step"]');
    const row=item?.parentElement;
    if (!item || !row || row.scrollWidth <= row.clientWidth) return;
    const offset = item.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if(offset < 0 || offset+item.clientWidth > row.clientWidth) {
      row.scrollLeft += offset - (row.clientWidth - item.clientWidth) / 2;
    }
  },[preview]);
  function revealBoard(){
    requestAnimationFrame(()=>stage.current?.scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"}));
  }
  function resetBoard(fen:string){
    stop();setStart(fen);setMoves([]);setPreview(null);setInput("");setError("");cue("switch");
    revealBoard();
  }
  function chooseFilm(value:string){
    if(!value)return;
    if(Number(value)===number && film) resetBoard(base);
    else navigate("coach",Number(value));
  }
  function showLine(index:number,button:HTMLButtonElement){
    const path=paths[index];
    if(!path)return;
    trigger.current=button;
    setPreview({index,at:1});
    cue(soundFor(path[0]));
    requestAnimationFrame(()=>{
      steps.current?.focus({preventScroll:true});
      const board=stage.current;
      if(!board)return;
      const wide=window.matchMedia("(min-width: 821px)").matches;
      if(wide)board.scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"});
      else {
        const table=board.querySelector<HTMLElement>(".table-space");
        (table??board).scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"});
      }
    });
  }
  function jump(at:number){
    if(!path||!preview||at<0||at>path.length)return;
    setPreview({...preview,at});
    cue(at? soundFor(path[at-1]):"switch");
  }
  function closeLine(){
    setPreview(null);
    trigger.current?.focus();
  }
  function acceptLine(){
    if(!preview||!path||!preview.at)return;
    setMoves([...moves,...path.slice(0,preview.at).map(move=>move.lan)]);
    setPreview(null);
    cue("switch");
  }
  function review(){
    if(fromReview && fromReview.game.start===start && moves.length===fromReview.at &&
      moves.every((move,i)=>move===fromReview.game.moves[i]))navigate("analysis");
    else look(studyRecord(start,moves));
  }
  function useSaved(saved:RecordGame){
    try{
      replay(saved.start,saved.moves);
      setStart(saved.start);setMoves(saved.moves);setInput("");setError("");cue("switch");revealBoard();
    }catch{setError(t("This saved game contains an invalid position or move.","সেভ করা খেলায় অবৈধ অবস্থান বা চাল আছে।"));}
  }
  const intro=<header className="mind-intro"><div><span className="label"><BrainCircuit size={15}/> CHESSMIND <span>/ 01</span></span><h2>{t("Beyond the move.","চালের গভীরে।")}<br/><em>{t("Into the why.","কারণের খোঁজে।")}</em></h2><p>{t("Bring a game, choose a film or play a few moves. Compare the replies and see what changes on the board.","নিজের খেলা আনুন, ভিডিও বাছুন অথবা কয়েকটি চাল দিন। প্রতিপক্ষের জবাব বদলালে বোর্ডে কী হয়, দেখে নিন।")}</p></div><div className="mind-seal"><BrainCircuit size={41} strokeWidth={1}/><span>{t("ENGINE × LEARNING","ইঞ্জিন × শেখা")}</span><small>{t("Our research. Your next idea.","আমাদের গবেষণা। আপনার নতুন ভাবনা।")}</small></div></header>;
  return <div className="platform-page mind-page">
    {intro}
    <div className="mind-navigation"><div role="group" aria-label={t("ChessMind rooms","ChessMind বিভাগ")}>{(["study","model","data"] as const).map((id,i)=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{i===0?<BookOpen size={16}/>:i===1?<FlaskConical size={16}/>:<Database size={16}/>}{[t("Study room","শেখার ঘর"),t("Our model","আমাদের মডেল"),t("Your data","আপনার ডেটা")][i]}</button>)}</div><span className={canStudy?"mind-online":"mind-offline"}><i/>{device?t("On this device · Stockfish 19","এই ডিভাইসে · Stockfish 19"):connected?t("Study service connected","স্টাডি সার্ভিস সংযুক্ত"):t("Service offline","সার্ভিস অফলাইন")}</span></div>
    {error&&<div className="mind-error" role="alert"><p>{error}</p><button aria-label={t("Dismiss error","বার্তা বন্ধ করুন")} onClick={()=>setError("")}><X size={17}/></button>{!canStudy&&<button className="slim-link" onClick={()=>void refresh()}>{t("Reconnect","আবার যুক্ত হোন")}</button>}</div>}
    {tab==="study"?<div className="mind-workspace">
      <div className="mind-board-column" ref={stage}>
        {currentSource && <button className="mind-film-link" onClick={()=>navigate("training",number)}>
          <Clapperboard size={17}/><span>{t(...currentSource.title)}</span><span>{t("Try the puzzle", "নিজে সমাধান করুন")} ↗</span>
        </button>}
        <Frame flip={flip} rotate={()=>setFlip(!flip)} panel={null} tools={path && preview ?
          <Travel at={preview.at} count={path.length} jump={jump}/> : <>
            <Tool label={t("Undo move","চাল ফেরান")} disabled={!moves.length} action={()=>setMoves(moves.slice(0,-1))}><Undo2 size={17}/></Tool>
            <Tool label={t("Reset position","শুরুতে ফিরুন")} action={()=>setMoves([])}><RotateCcw size={16}/></Tool>
          </>}>
          <div className="mind-board-label">
            <span>{path&&preview ? t("Line ","লাইন ")+(preview.index+1)+" · "+preview.at+" / "+path.length :
              game.isGameOver()?t("Final position","শেষ অবস্থান"):game.turn()==="w"?t("White to explore","সাদা নিয়ে দেখুন"):t("Black to explore","কালো নিয়ে দেখুন")}</span>
            <span>{path ? ply?.san??t("Start","শুরু") : t("Free study · no clock","স্বাধীন স্টাডি · ঘড়ি নেই")}</span>
          </div>
          <Board fen={shown} {...style} flip={flip} last={ply??last} onPlay={play} disabled={!!path||game.isGameOver()} label={t("ChessMind study board","ChessMind স্টাডি বোর্ড")}/>
        </Frame>
      </div>
      <div className="mind-reading">
        {path && preview ? <div ref={steps} className="mind-steps" tabIndex={-1} role="group" aria-label={t("Variation preview","সম্ভাব্য চালের লাইন")}
          onKeyDown={event=>{
            if(event.key==="Escape")closeLine();
            else if(event.key==="ArrowRight")jump(preview.at+1);
            else if(event.key==="ArrowLeft")jump(preview.at-1);
            else return;
            event.preventDefault();
          }}>
          <div className="mind-notation" lang="en">
            <button aria-current={preview.at===0?"step":undefined} onClick={()=>jump(0)}>{t("Start","শুরু")}</button>
            {path.map((move,index)=><button key={index} aria-current={preview.at===index+1?"step":undefined}
              onClick={()=>jump(index+1)}><small>{move.color==="w"?move.before.split(" ")[5]+".":index===0?move.before.split(" ")[5]+"…":""}</small>{move.san}</button>)}
          </div>
          <p role="status">{ply?describeStep(ply.before,ply.lan,locale):t("Use the arrows or choose a move to walk through this line.","তীরচিহ্ন বা চাল বেছে লাইনটি দেখুন।")}</p>
          <div className="desk-pair">
            <button className="desk-button" onClick={closeLine}>{t("Back to position","আগের অবস্থানে ফিরুন")}</button>
            <button className="desk-button highlight" onClick={acceptLine} disabled={!preview.at}>{t("Keep moves","চালগুলো রাখুন")}<ArrowRight size={15}/></button>
          </div>
        </div> : <div className="mind-task"><span className="label">{t("01 / Ask the board","০১ / বোর্ডকে জানুন")}</span><h3>{t("Find the idea.","ভাবনাটি খুঁজুন।")}</h3><p>{t("Ask why a move works or compare two plans. Choose a line to try each move on the board.","একটি চাল কেন কাজ করে দেখুন অথবা দুটি পরিকল্পনা মিলিয়ে দেখুন। বোর্ডে চালগুলো পরীক্ষা করতে একটি লাইন বাছুন।")}</p><div className="desk-pair"><button className="desk-button highlight" disabled={!canStudy||working} onClick={()=>void analyze("explain")}>{working?<LoaderCircle className="mind-spin" size={17}/>:<BrainCircuit size={17}/>} {t("Explain position","অবস্থান বুঝিয়ে দিন")}</button><button className="desk-button" disabled={!canStudy||working} onClick={()=>void analyze("plan")}>{t("Make a plan","পরিকল্পনা দিন")}</button></div>{working&&<div className="mind-progress" role="status"><span>{depth>0?t("Searching at depth ","ইঞ্জিনের গভীরতা ")+depth+"…":phase==="queued"?t("Waiting for the engine…","ইঞ্জিনের অপেক্ষায়…"):t("Reading legal continuations…","বৈধ লাইন বিশ্লেষণ হচ্ছে…")}</span><button onClick={stop}>{t("Cancel","বাতিল")}</button></div>}<small><ShieldCheck size={14}/>{device?t("For study only. This position stays on your device.","শুধু শেখার জন্য। এই অবস্থান আপনার ডিভাইসেই থাকে।"):t("Study only. Assistance is blocked during your live online games.","শুধু স্টাডির জন্য। আপনার লাইভ অনলাইন খেলার সময় সাহায্য বন্ধ থাকে।")}</small></div>}
        {activeAnswer?<motion.div ref={reading} className="mind-answer" initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}><div className="mind-answer-head"><span className="label">{t("02 / Follow the thread","০২ / ভাবনার সূত্র ধরুন")}</span><button aria-label={t("Download study report","স্টাডি রিপোর্ট নামান")} onClick={()=>saveText(JSON.stringify(activeAnswer,null,2),"chessmind-study.json","application/json")}><ArrowDownToLine size={17}/></button></div><h3 role="status">{activeAnswer.coaching.headline}</h3>
          {!!activeAnswer.engine.lines.length&&<div className="mind-lines">
            <div className="mind-lines-title"><strong>{activeAnswer.engine.name}</strong><span>{t("Depth ","গভীরতা ")}{activeAnswer.engine.depth} · {t("White’s view","সাদার দিক থেকে")}</span></div>
            {activeAnswer.engine.lines.map((line,i)=><button key={line.uci} type="button" disabled={!paths[i]}
              aria-pressed={preview?.index===i} aria-label={t("Preview line ","লাইন দেখুন ")+(i+1)+" · "+line.san+" · "+score(line)}
              onClick={event=>showLine(i,event.currentTarget)}>
              <span>{i+1}</span><strong>{line.san}</strong><b>{score(line)}</b>
              <small>{paths[i]?.slice(1,6).map(move=>move.san).join(" ")}</small><ArrowRight size={14}/>
            </button>)}
            <p>{t("Choose a line to play it through on the board.","বোর্ডে চাল ধরে দেখতে একটি লাইন বাছুন।")}</p>
          </div>}
          <div className="mind-prose">{activeAnswer.coaching.paragraphs.map((paragraph,i)=><p key={i}>{paragraph}</p>)}</div>
          {activeAnswer.policy&&activeAnswer.policy.candidates.length>0&&<div className="mind-policy"><span className="label">{t("Experimental learned policy","পরীক্ষামূলক শেখা পলিসি")}</span><p>{t("Move likelihood learned from the recorded training corpus. These are model probabilities, not winning chances.","Training corpus থেকে শেখা চালের সম্ভাবনা। এগুলো model-এর probability, জেতার সম্ভাবনা নয়।")}</p><div>{activeAnswer.policy.candidates.slice(0,3).map(candidate=><span key={candidate.uci}><b>{candidate.san}</b><small>{percent(candidate.probability)}</small><i style={{width:percent(candidate.probability)}}/></span>)}</div></div>}
          <div className="mind-focus">{activeAnswer.coaching.focus.map((item,i)=><button key={i} onClick={()=>item.mode==="analysis"?review():navigate(item.mode)}><span>0{i+1}</span><div><strong>{item.title}</strong><small>{item.description}</small></div><ArrowRight size={17}/></button>)}</div>
          <details className="mind-method"><summary>{t("Sources & method","সূত্র ও পদ্ধতি")}<ChevronDown size={15}/></summary><p>{t("Original curated lessons; explanations are generated by verified rules, without a language model.","আমাদের লেখা পাঠ ও যাচাই করা নিয়ম থেকে ব্যাখ্যা তৈরি হয়; এখানে language model ব্যবহৃত হয়নি।")}</p><ul>{activeAnswer.coaching.sources.map(source=><li key={source.id}>{source.title}</li>)}</ul><small>{activeAnswer.trace.knowledgeVersion} · {activeAnswer.trace.elapsedMs} ms · {activeAnswer.trace.legalMoves} {t("legal moves","বৈধ চাল")}</small></details>
        </motion.div>:<div className="mind-empty"><span className="mind-orbit"><BrainCircuit size={34} strokeWidth={1}/></span><h3>{t("Every position has a question.","প্রতিটি অবস্থানে একটি প্রশ্ন।")}</h3><p>{t("Make a move, import a game, or begin here. Your analysis stays private to this study session and is never added to training automatically.","একটি চাল দিন, খেলা আনুন অথবা এখান থেকেই শুরু করুন। বিশ্লেষণ এই স্টাডি সেশনেই থাকে; নিজে থেকে training-এ যোগ হয় না।")}</p><span className="label">{t("CALCULATE / UNDERSTAND / RETURN","হিসাব / বোঝা / আবার চেষ্টা")}</span></div>}
      </div>
      <div className="mind-position">
        <label htmlFor="mind-import">{t("Bring a position","নিজের অবস্থান আনুন")}</label>
        <textarea id="mind-import" spellCheck={false} value={input} onChange={e=>setInput(e.target.value)} placeholder={t("Paste a FEN or one PGN game…","একটি FEN বা PGN খেলা দিন…")} maxLength={120000} rows={3}/>
        <div className="desk-pair">
          <button className="desk-button" disabled={!input.trim()} onClick={()=>load(input)}>{t("Load position","অবস্থান খুলুন")}<ArrowRight size={15}/></button>
          <button className="desk-button" onClick={()=>resetBoard(DEFAULT_POSITION)}>{t("New board","নতুন বোর্ড")}</button>
        </div>
        <label className="mind-library">{t("From the films","ভিডিও থেকে")}
          <select value={currentSource?number:""} onChange={e=>chooseFilm(e.target.value)}>
            <option value="">{t("Choose a film position","ভিডিওর অবস্থান বাছুন")}</option>
            {filmLessons.map((lesson,i)=><option value={i+3} key={lesson.slug}>{t(...lesson.title)}</option>)}
          </select>
        </label>
        {archive.length>0&&<label className="mind-library">{t("From your library","আপনার লাইব্রেরি থেকে")}
          <select value="" onChange={e=>{const saved=archive.find(row=>row.id===e.target.value);if(saved)useSaved(saved);}}>
            <option value="">{t("Choose a saved game","সেভ করা খেলা বাছুন")}</option>
            {archive.map(row=><option value={row.id} key={row.id}>{row.white} — {row.black}</option>)}
          </select>
        </label>}
      </div>
    </div>:tab==="model"?<ResearchModel card={card} active={!!status?.policy&&status.policy.version===card?.version} coach={status?.coach} refresh={device?undefined:()=>void refresh()}/>:device?<section className="mind-device-data">
      <ShieldCheck size={32}/><div><h3>{t("Study on this device","এই ডিভাইসে শিখুন")}</h3>
      <p>{t("Stockfish runs in your browser. Positions, imported games and reports stay here. The study room does not upload your games or use them to train a model.","Stockfish আপনার ব্রাউজারে চলে। অবস্থান, আনা খেলা ও রিপোর্ট এখানেই থাকে। স্টাডি রুম থেকে আপনার খেলা আপলোড করা হয় না এবং মডেল শেখানোর কাজেও ব্যবহার করা হয় না।")}</p>
      <p>{t("Training contributions and consent settings are available only on the study server.","গবেষণার জন্য খেলা দেওয়া ও অনুমতির সেটিংস শুধু স্টাডি সার্ভারেই পাওয়া যায়।")}</p></div>
    </section>:<section className="mind-data"><div><span className="label">{t("Permission comes first.","সবার আগে আপনার অনুমতি।")}</span><h3>{t("Your games.","আপনার খেলা।")}<br/><em>{t("Your choice.","আপনার সিদ্ধান্ত।")}</em></h3><p>{t("Playing and studying never opts you into model training. Share a main line only when you choose to help our research.","খেলা বা স্টাডি করলেই model training-এর অনুমতি দেওয়া হয় না। আমাদের গবেষণায় সাহায্য করতে চাইলেই একটি খেলার মূল লাইন দিন।")}</p><div className="mind-consent"><ShieldCheck size={23}/><div><strong>{t("Training contributions","ট্রেনিংয়ে অবদান")}</strong><p>{t("Off by default. Turn off to withdraw all your contributions and stop affected models from serving.","শুরুতে বন্ধ। বন্ধ করলে আপনার সব অবদান সরবে এবং সংশ্লিষ্ট model ব্যবহার বন্ধ হবে।")}</p></div><button role="switch" aria-checked={consent} aria-label={t("Allow training contributions","ট্রেনিংয়ের জন্য খেলা দেওয়ার অনুমতি")} disabled={!connected||busy} className="desk-toggle" onClick={()=>void changeConsent(!consent)}><i/></button></div><div className="mind-data-note"><Database size={18}/><p>{t("Only legal main-line moves and the starting FEN are saved. Names, comments and PGN headers are discarded. Use an account to retain access across devices. Guest access depends on this browser’s session cookie. Keep your own original game files.","শুধু বৈধ মূল লাইনের চাল ও শুরুর FEN রাখা হয়। নাম, মন্তব্য ও PGN header বাদ দেওয়া হয়। একাধিক device থেকে পেতে account ব্যবহার করুন। Guest প্রবেশাধিকার এই browser-এর session cookie-এর ওপর নির্ভর করে। মূল খেলার ফাইল নিজের কাছে রাখুন।")}</p></div></div><div className="mind-contribute"><label htmlFor="mind-pgn">{t("One game. A useful contribution.","একটি খেলা। শেখার সুযোগ।")}</label><textarea id="mind-pgn" rows={7} maxLength={32768} value={pgn} onChange={e=>setPgn(e.target.value)} placeholder={t("Paste one PGN game (4–500 half-moves)…","একটি PGN খেলা দিন (৪–৫০০ অর্ধচাল)…")} disabled={!consent||busy}/><label className="mind-rights"><input type="checkbox" checked={rights} disabled={!consent||busy} onChange={e=>setRights(e.target.checked)}/><span>{t("I have permission to contribute these moves for model training.","এই চালগুলো model training-এ দেওয়ার অনুমতি আমার আছে।")}</span></label><button className="desk-button highlight" disabled={!consent||!rights||!pgn.trim()||busy||!connected} onClick={()=>void contribute()}>{busy?<LoaderCircle size={16} className="mind-spin"/>:<ArrowRight size={16}/>} {t("Contribute game","খেলা যোগ করুন")}</button><div className="mind-receipts"><span className="label">{t("Your contributions","আপনার অবদান")} / {receipts.length}</span>{receipts.length?receipts.map(receipt=><div key={receipt.id}><div><strong>{receipt.positions} {t("positions","অবস্থান")}</strong><small>{receipt.id.slice(0,21)}…</small></div><button disabled={busy} aria-label={t("Delete contribution","অবদান মুছুন")} onClick={()=>void remove(receipt.id)}><Trash2 size={17}/></button></div>):<p>{t("Nothing shared. Your study is private.","কিছু দেওয়া হয়নি। আপনার স্টাডি ব্যক্তিগত।")}</p>}</div></div></section>}
    <footer className="mind-footer"><span>ROOKAXIS RESEARCH <i>↗</i></span><p>{t("Original neural research. Stockfish analysis. Verified bilingual coaching. Experimental models stay withheld until approved.","নিজস্ব neural গবেষণা। Stockfish বিশ্লেষণ। যাচাই করা দ্বিভাষিক coaching। অনুমোদনের আগে পরীক্ষামূলক model চালু হয় না।")}</p></footer>
  </div>;
}
