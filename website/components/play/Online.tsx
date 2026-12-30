"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Download, Eye, Flag, Globe, Handshake, History, Link2, LoaderCircle, LogOut, Radio, RotateCcw, Users } from "lucide-react";
import { DEFAULT_POSITION, exportPgn, opposite, replay, soundFor, type Color, type PlayMove, type Result } from "@/lib/chess";
import { clocks, type Clock, type RecordGame, type Side, type Timing } from "@/lib/match";
import { PLAY, ROOMS_URL, withBasePath } from "@/lib/config";
import { saveGame } from "@/lib/storage";
import { saveText } from "@/lib/download";
import { usePreferences } from "../Preferences";
import { CopyButton } from "../Common";
import Board from "../Board";
import { Sides } from "./PlayGame";
import { Confirmation, Frame, GameEnd, Moves, Player, TimingPicker, Travel, useColor } from "./controls";
import { useDesk } from "./DeskContext";

type State={
  code:string;quick:boolean;created:number;round:number;
  players:Record<Color,string|null>;here:Record<Color,boolean>;awayUntil:Record<Color,number|null>;
  timing:Timing;moves:string[];active:boolean;ended:Result|null;clock:Clock;
  draw:Color|null;again:Color|null;spectators:number;serverTime:number;
  durable?:boolean;recoveredAt?:number|null;historyCount?:number;
};
type RoomRound={round:number;finished:number;timing:Timing;game:RecordGame};
type Ticket={code:string;key?:string;side:Color|null};
type Status="offline"|"connecting"|"ready"|"retrying"|"static";
const ticketKey="rookaxis.room.v1";
const codeText=(input:string)=>input.toUpperCase().replace(/[^A-Z2-9]/g,"").slice(0,8);

function roomLocation(code?:string,watch=false) {
  const url=new URL(PLAY,window.location.origin);
  url.searchParams.set("mode","online");
  if(code)url.searchParams.set(watch?"watch":"room",code);
  return url.href;
}

async function endpoint(){
  // Give room seats the same HttpOnly study identity as ChessMind. The server
  // can then enforce live-game assistance policy across tabs and reconnects.
  const study=(process.env.NEXT_PUBLIC_CHESSMIND_URL||withBasePath("/api/chessmind")).replace(/\/$/,"");
  try{await fetch(study+"/session",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:"{}"});}catch{}
  if(ROOMS_URL)return ROOMS_URL;
  const config=await fetch(withBasePath("/room-config.json"),{cache:"no-store"});
  if(!config.ok||!(await config.json()).active)return "";
  return (location.protocol==="https:"?"wss://":"ws://")+location.host+withBasePath("/rooms");
}

function useRoom(){
  const {cue}=usePreferences();
  const sound=useRef(cue);sound.current=cue;
  const channel=useRef<WebSocket|null>(null);
  const ticket=useRef<Ticket|null>(null);
  const [status,setStatus]=useState<Status>("connecting");
  const [room,setRoom]=useState<State|null>(null);
  const [side,setSide]=useState<Color|null>(null);
  const [code,setCode]=useState("");
  const [error,fail]=useState("");
  const [waiting,wait]=useState(false);
  const [attempt,retry]=useState(0);
  const [invited,invite]=useState(false);
  const [watching,spectate]=useState(false);
  const [durable,setDurable]=useState(false);
  const [games,setGames]=useState<RoomRound[]>([]);
  const [historyLoading,loadHistory]=useState(false);
  const send=useCallback((kind:string,params:object={})=>{
    const ws=channel.current;
    if(!ws||ws.readyState!==WebSocket.OPEN){fail("offline");return;}
    if(kind!=="history"){wait(true);fail("");}else fail("");
    ws.send(JSON.stringify({kind,...params}));
  },[]);
  const forget=useCallback(()=>{
    ticket.current=null;
    try{sessionStorage.removeItem(ticketKey);}catch{}
    setRoom(null);setSide(null);fail("");wait(false);invite(false);spectate(false);
    setGames([]);loadHistory(false);
    history.replaceState(history.state,"",roomLocation());
  },[]);
  useEffect(()=>{
    let active=true,tries=0,timer=0;
    let previous:State|null=null;
    const params=new URLSearchParams(window.location.search);
    const shared=codeText(params.get("room")||params.get("watch")||"");
    if(shared){setCode(shared);invite(true);spectate(params.has("watch"));}
    try{
      const last=JSON.parse(sessionStorage.getItem(ticketKey)||"null") as Ticket|null;
      if(last?.code&&(!shared||last.code===shared))ticket.current=last;
    }catch{}
    function open(url:string){
      if(!active)return;
      let socket:WebSocket;
      try{socket=new WebSocket(url);}catch{setStatus("offline");return;}
      channel.current=socket;
      socket.onmessage=event=>{
        if(!active)return;
        const msg=JSON.parse(event.data);
        wait(false);
        if(msg.kind==="ready"){
          tries=0;setStatus("ready");setDurable(msg.durable===true);fail("");
          if(ticket.current){
            const {key,code}=ticket.current;
            send(key?"resume":"watch",{code,key});
          }
        }else if(msg.kind==="seat"){
          const seat:Ticket={side:msg.side,key:msg.key,code:msg.code};
          ticket.current=seat;
          setSide(seat.side);setCode(seat.code);fail("");
          history.replaceState(history.state,"",roomLocation(seat.code,!seat.side));
          try{sessionStorage.setItem(ticketKey,JSON.stringify(seat));}catch{}
        }else if(msg.kind==="position"){
          const snapshot:State=msg.state;
          snapshot.clock.at=Date.now();
          if(previous?.code===snapshot.code&&snapshot.moves.length===previous.moves.length+1){
            const last=replay(DEFAULT_POSITION,snapshot.moves).history({verbose:true}).at(-1);
            if(last)sound.current(soundFor(last));
          }else if(!previous?.active&&snapshot.active)sound.current("open");
          previous=snapshot;setRoom(snapshot);
        }else if(msg.kind==="history"){
          setGames(msg.games);loadHistory(false);
        }else if(msg.kind==="error"){
          loadHistory(false);
          if(msg.code==="missing"&&ticket.current)forget();
          fail(msg.code);
        }else if(["expired","left","replaced"].includes(msg.kind)){
          previous=null;forget();
          if(msg.kind!=="left")fail(msg.kind);
        }
      };
      socket.onclose=()=>{
        if(!active)return;
        wait(false);
        loadHistory(false);
        if(tries>=5||!ticket.current){setStatus("offline");return;}
        setStatus("retrying");
        timer=window.setTimeout(()=>open(url),Math.min(6000,700*2**tries++));
      };
    }
    setStatus("connecting");
    endpoint().then(url=>{if(active){if(url)open(url);else setStatus("static");}})
      .catch(()=>{if(active)setStatus("offline");});
    return ()=>{active=false;window.clearTimeout(timer);channel.current?.close();channel.current=null;};
  },[attempt,send,forget]);
  useEffect(()=>{
    if(!room?.historyCount){setGames([]);loadHistory(false);return;}
    if(status!=="ready")return;
    loadHistory(true);send("history");
  },[room?.code,room?.historyCount,room?.round,room?.ended?.reason,status,send]);
  return {status,room,side,code,setCode,error,send,waiting,invited,watching,durable,games,historyLoading,retry:()=>retry(i=>i+1),forget};
}

function Disconnect({until,received}:{until:number;received:number}){
  const {t}=usePreferences();
  const [left,set]=useState(90);
  useEffect(()=>{
    const at=Date.now()+until-received;
    const update=()=>set(Math.max(0,Math.ceil((at-Date.now())/1000)));
    update();const id=window.setInterval(update,500);return ()=>clearInterval(id);
  },[received,until]);
  return <p className="mistake" role="status">{t("Waiting for the opponent to reconnect","প্রতিপক্ষের ফেরার অপেক্ষা")} · {left}s</p>;
}

function RoomHistory({games,count,loading,locked,durable}:{games:RoomRound[];count:number;loading:boolean;locked:boolean;durable:boolean}){
  const {t,bn}=usePreferences();
  const {look}=useDesk();
  const [showAll,reveal]=useState(false);
  const date=(stamp:number)=>new Intl.DateTimeFormat(bn?"bn-BD":"en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(stamp);
  return <details className="room-history">
    <summary><span><History size={16}/>{t("Room history","রুমের ইতিহাস")}<b>{count}</b></span><ChevronDown size={16}/></summary>
    <div className="room-history-content">
      <p className="desk-note">{durable?t("The latest 20 completed rounds stay here for up to 7 days. Keep the room code and download a PGN to keep your own copy.","শেষ হওয়া সর্বশেষ ২০ রাউন্ড এখানে সর্বোচ্চ ৭ দিন থাকে। রুম কোড রাখুন এবং নিজের কপির জন্য PGN ডাউনলোড করুন।"):t("Completed rounds from this room. Download a PGN to keep a copy.","এই রুমের শেষ হওয়া রাউন্ড। কপি রাখতে PGN ডাউনলোড করুন।")}</p>
      {loading&&<p className="desk-note" role="status"><LoaderCircle className="spinning" size={14}/>{t("Loading rounds…","রাউন্ড লোড হচ্ছে…")}</p>}
      {!loading&&!games.length&&<p className="desk-note">{t("Your first completed game will appear here.","প্রথম খেলা শেষ হলে এখানে দেখা যাবে।")}</p>}
      {(showAll?games:games.slice(0,3)).map(({round,finished,timing,game})=><article className="room-round" key={game.id}>
        <div className="room-round-meta"><span>{t("Round","রাউন্ড")} {round}</span><time dateTime={new Date(finished).toISOString()}>{date(finished)}</time></div>
        <div className="room-round-players"><span>{game.white}<small> / </small>{game.black}</span><strong lang="en">{game.ended?.winner==="w"?"1–0":game.ended?.winner==="b"?"0–1":"½–½"}</strong></div>
        <div className="room-round-actions"><span className="desk-note">{timing.minutes?`${timing.minutes} + ${timing.bonus}`:t("No clock","সময়হীন")} · {Math.ceil(game.moves.length/2)} {t("moves","চাল")}</span>
          <button type="button" className="slim-link" disabled={locked} title={locked?t("Finish your live game to analyse a round.","রাউন্ড বিশ্লেষণের আগে চলতি খেলা শেষ করুন।"):undefined} onClick={()=>look(game)}>{t("Analyse","বিশ্লেষণ")}</button>
          <button type="button" className="slim-link" onClick={()=>saveText(exportPgn(replay(game.start,game.moves),game.ended,game.white,game.black,game.date)+"\n",game.id+".pgn","application/x-chess-pgn;charset=utf-8")} aria-label={t(`Download round ${round} PGN`,`রাউন্ড ${round} PGN ডাউনলোড`)}><Download size={13}/>PGN</button>
        </div>
      </article>)}
      {games.length>3&&<button type="button" className="slim-link" onClick={()=>reveal(!showAll)}>{showAll?t("Show fewer","কম দেখুন"):t(`Show all ${games.length} rounds`,`সব ${games.length} রাউন্ড দেখুন`)}</button>}
      {locked&&games.length>0&&<p className="desk-note">{t("Analysis opens after your live game ends.","চলতি খেলা শেষ হলে বিশ্লেষণ খুলবে।")}</p>}
    </div>
  </details>;
}

export default function Online(){
  const {t,cue}=usePreferences();
  const color=useColor();
  const {style,protect,navigate,notice}=useDesk();
  const {status,room,side,code,setCode,error,waiting,send,invited,watching,durable,games,historyLoading,retry,forget}=useRoom();
  const [tab,choose]=useState<"friend"|"quick"|"join">("friend");
  const [name,changeName]=useState("");
  const [timing,setTiming]=useState(clocks[3]);
  const [seat,chooseSeat]=useState<Side>("random");
  const [flip,rotate]=useState(false);
  const [confirmation,ask]=useState(false);
  const [position,seek]=useState<number|null>(null);
  const [link,reveal]=useState(false);
  const ready=status==="ready";
  const active=!!room?.active&&!!side;
  const other=side?opposite(side):null;
  const game=useMemo(()=>replay(DEFAULT_POSITION,room?.moves||[]),[room?.moves]);
  const history=useMemo(()=>game.history({verbose:true}),[game]);
  const at=position==null?history.length:Math.min(position,history.length);
  const past=at<history.length;
  const view=past?replay(DEFAULT_POSITION,room!.moves,at):game;
  const record:RecordGame|undefined=room?{id:"room-"+room.code+"-"+room.round,kind:"online",side:side||undefined,date:room.created,
    start:DEFAULT_POSITION,white:room.players.w||"White",black:room.players.b||"Black",moves:room.moves,ended:room.ended}:undefined;
  const completed=useRef("");
  useEffect(()=>{
    if(record?.ended&&side&&completed.current!==record.id){
      completed.current=record.id;
      if(!saveGame(record))notice(t("Save a copy by downloading the PGN.","PGN ডাউনলোড করে একটি কপি রাখুন।"));
    }
  },[record,side,t,notice]);
  useEffect(()=>{if(invited)choose("join");},[invited]);
  useEffect(()=>{rotate(side==="b");seek(null);reveal(false);},[side,room?.round]);
  useEffect(()=>{
    if(!active){ask(false);return;}
    protect(true);
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
    window.addEventListener("beforeunload",warn);
    return ()=>{protect(false);window.removeEventListener("beforeunload",warn);};
  },[active,protect]);
  const errors:Record<string,string>={
    missing:t("Room not found. Check the code.","রুম পাওয়া যায়নি। কোড ঠিক আছে কি না দেখুন।"),
    full:t("Both seats are taken. You can watch instead.","দুই আসন পূর্ণ। দর্শক হিসেবে দেখতে পারেন।"),
    away:t("The other player is offline.","অন্য খেলোয়াড় এখন অফলাইন।"),
    expired:t("This room expired.","রুমের সময় শেষ।"),replaced:t("Game is open in another tab.","খেলা অন্য ট্যাবে চলছে।"),
    turn:t("Wait for your turn.","নিজের চালের জন্য অপেক্ষা করুন।"),busy:t("Server is busy. Try later.","সার্ভার ব্যস্ত। পরে চেষ্টা করুন।"),
    move:t("That move was rejected.","চালটি গ্রহণ করা হয়নি।"),
    storage:t("Game storage is unavailable. Reconnect once the server is back; only confirmed moves are saved.","খেলা সংরক্ষণে সমস্যা হচ্ছে। সার্ভার ফিরলে আবার সংযোগ দিন; শুধু নিশ্চিত হওয়া চাল সংরক্ষিত আছে।"),
    offline:t("Connection lost. Reconnect to continue.","সংযোগ বিচ্ছিন্ন। চালিয়ে যেতে আবার সংযোগ দিন।")
  };
  const onPlay:PlayMove=(from,to,promotion)=>{
    if(!room||!active||waiting||side!==game.turn()||past)return;
    send("move",{uci:from+to+(promotion||""),ply:room.moves.length,round:room.round});
  };
  const hostLocal=typeof window!=="undefined"&&["localhost","127.0.0.1","[::1]"].includes(location.hostname);
  const connect=(kind:string)=>{cue("open");send(kind,{name,minutes:timing.minutes,side:seat,code});};
  const stateLine=<div role="status" className="online-status">
    {error&&<p className="mistake">{errors[error]||t("Please try again.","আবার চেষ্টা করুন।")}</p>}
    {!ready&&status!=="static"&&<div className="desk-line"><span>{status==="offline"?t("Disconnected","সংযোগ নেই"):status==="connecting"?t("Connecting…","যোগাযোগ হচ্ছে…"):t("Reconnecting…","ফিরে আসছে…")}</span>
      {status==="offline"&&<button onClick={retry} className="slim-link">{t("Reconnect","আবার সংযোগ দিন")}</button>}</div>}
  </div>;
  const lobby=status==="static"?<div className="room-lobby">
    <Globe size={28}/><h2>{t("Rooms offline","রুম অফলাইন")}</h2>
    <p className="desk-note">{t("This host serves the board without a room server. Share one screen or play Stockfish here.","এই সাইটে রুম সার্ভার নেই। একই স্ক্রিনে দুজন খেলুন অথবা স্টকফিশের সঙ্গে খেলুন।")}</p>
    <button className="desk-button highlight" onClick={()=>navigate("computer")}>{t("Play on this device","এই ডিভাইসে খেলুন")}<ArrowRight size={16}/></button>
  </div>:<div className="room-lobby">
    {stateLine}
    <div className="desk-switch">
      {(["friend","quick","join"] as const).map(k=><button key={k} onClick={()=>{choose(k);cue("switch");}} aria-pressed={tab===k}>
        {k==="friend"?t("Invite","আমন্ত্রণ"):k==="quick"?t("Quick match","দ্রুত খেলা"):t("Join","যোগ দিন")}
      </button>)}
    </div>
    <label className="desk-input">{t("Display name (optional)","নাম (ঐচ্ছিক)")}<input maxLength={25} value={name} onChange={e=>changeName(e.target.value)} placeholder={t("Guest","অতিথি")}/></label>
    {tab==="join"?<>
      <label className="desk-input">{t("Room code","রুম কোড")}<input autoComplete="off" lang="en" className="code-input" value={code} onChange={e=>setCode(codeText(e.target.value))} placeholder="ABCDEFGH" maxLength={8}/></label>
      <div className="desk-pair">
        <button className={"desk-button"+(watching?"":" highlight")} disabled={!ready||waiting||code.length!==8} onClick={()=>connect("join")}><Users size={16}/>{t("Join game","খেলায় যোগ দিন")}</button>
        <button className={"desk-button"+(watching?" highlight":"")} disabled={!ready||waiting||code.length!==8} onClick={()=>connect("watch")}><Eye size={16}/>{t("Watch","দেখুন")}</button>
      </div>
      <button className="slim-link" disabled={!ready||waiting||code.length!==8} onClick={()=>send("history",{code})}><History size={15}/>{t("Find past rounds","আগের রাউন্ড খুঁজুন")}</button>
      {!!games.length&&games[0].game.id.startsWith("room-"+code+"-")&&<RoomHistory games={games} count={games.length} loading={historyLoading} locked={false} durable={durable}/>}
    </>:<>
      <TimingPicker timing={timing} onSelect={setTiming} online/>
      {tab==="friend"?<Sides side={seat} choose={chooseSeat}/>:<p className="desk-note">{t("Pair with the next available player on this server using the same clock. Colours are random.","এই সার্ভারে একই সময়সীমার পরবর্তী খেলোয়াড়ের সঙ্গে খেলুন। পক্ষ স্বয়ংক্রিয়ভাবে বাছা হবে।")}</p>}
      <button className="desk-button wide highlight" disabled={!ready||waiting} onClick={()=>connect(tab==="friend"?"create":"quick")}>
        {tab==="friend"?t("Create room","রুম তৈরি করুন"):t("Find a player","খেলোয়াড় খুঁজুন")}<ArrowRight size={17}/>
      </button>
    </>}
    <p className="desk-note room-foot">{t("Casual games. No engine assistance. A disconnected player has 90 seconds to return while their clock runs.","বন্ধুত্বপূর্ণ খেলা। ইঞ্জিন নিষিদ্ধ। সংযোগ গেলে ৯০ সেকেন্ডের মধ্যে ফিরুন। ঘড়ি চলবে।")}</p>
    {durable&&<p className="desk-note room-storage-note"><History size={14}/>{t("Rooms and confirmed moves survive server restarts. Clocks keep running.","সার্ভার রিস্টার্ট হলেও রুম ও নিশ্চিত চাল ফিরে আসে। ঘড়ি চলতে থাকে।")}</p>}
  </div>;
  const share=room&&<div className="invite-block">
    <span className="label">{t("Room code","রুম কোড")}</span>
    <div className="desk-line"><strong lang="en">{room.code}</strong><CopyButton text={room.code} label={t("Copy code","কোড কপি")}/></div>
    <div className="desk-line"><Link2 size={15}/><code>{roomLocation(room.code,room.active)}</code>
      <CopyButton text={roomLocation(room.code,room.active)} label={t("Copy link","লিংক কপি")}/></div>
    {hostLocal&&<p className="desk-note">{t("Local preview. The link works in another browser on this device.","স্থানীয় প্রিভিউ। এই ডিভাইসের অন্য ব্রাউজারে লিংকটি কাজ করবে।")}</p>}
  </div>;
  const leave=<button type="button" className="desk-button" onClick={()=>{if(ready)send("leave");else forget();choose("friend");}}><LogOut size={15}/>{t("Leave room","রুম ছাড়ুন")}</button>;
  const panel=!room?lobby:<div className="room-lobby">
    {stateLine}
    {!!room.recoveredAt&&room.created<=room.recoveredAt&&<div className="room-recovered" role="status"><RotateCcw size={16}/><p>{t("Game restored after a server restart. Your confirmed moves are here; the clock kept running.","সার্ভার রিস্টার্টের পর খেলা ফিরে এসেছে। নিশ্চিত চালগুলো আছে; ঘড়ি চলতে থেকেছে।")}</p></div>}
    {!room.active&&!room.ended?<><div className="match-info">
      <LoaderCircle className="spinning" size={21}/>
      <h2>{room.quick?t("Finding a player…","প্রতিপক্ষ খুঁজছি…"):t("Waiting for a friend","বন্ধুর অপেক্ষায়")}</h2></div>
      {room.quick?<p className="desk-note">{t("This board will open as soon as another player picks the same clock.","আরেকজন একই সময়সীমা বাছলেই খেলা শুরু হবে।")}</p>:share}
      {leave}
    </>:<>
      {room.ended?<GameEnd game={record!} extra={side&&<button className="desk-button highlight" disabled={waiting||!ready||!room.here[opposite(side)]} onClick={()=>send("again")}>
        {room.again===side?t("Cancel rematch","আবার খেলার প্রস্তাব বাতিল"):room.again?t("Accept rematch","আবার খেলুন"):t("Offer rematch","আবার খেলার প্রস্তাব")}
      </button>}/>:
        <div className="match-info">
          <div className="label"><Radio size={14}/> {side?t("Live game","চলছে"):t("Watching","দেখছেন")}　·　{room.code}</div>
          <h2 aria-live="polite">{past?t("Replay","রিপ্লে"):side===game.turn()?t("Your move","আপনার চাল"):color(game.turn())+t(" to play","র চাল")}</h2>
        </div>}
      {active&&other&&room.awayUntil[other]&&<Disconnect until={room.awayUntil[other]} received={room.serverTime}/>}
      {active&&room.draw===other&&<div className="desk-line">
        <button className="slim-link" onClick={()=>send("draw")}>{t("Accept draw","ড্র মানুন")}</button>
        <button className="slim-link" onClick={()=>send("decline")}>{t("Decline","বাতিল")}</button>
      </div>}
      <div className="desk-line"><span className="desk-note"><Eye size={15}/> {room.spectators}</span>
        {!room.ended&&<button className="slim-link" onClick={()=>reveal(!link)}><Link2 size={14}/>{t("Spectator link","দর্শক লিংক")}</button>}</div>
      {link&&!room.ended&&share}
      <Moves history={history} at={at} jump={i=>seek(i===history.length?null:i)}/>
      {past&&<button className="desk-button highlight" onClick={()=>seek(null)}>{t("Latest position","শেষ অবস্থান দেখুন")}</button>}
      {active?<div className="game-actions">
        {room.draw!==other&&<button disabled={!ready} onClick={()=>send("draw")}><Handshake size={16}/>{room.draw?t("Cancel offer","প্রস্তাব বাতিল"):t("Offer draw","ড্র প্রস্তাব")}</button>}
        <button disabled={!ready} onClick={()=>ask(true)}><Flag size={16}/>{t("Resign","হার মানুন")}</button>
      </div>:leave}
    </>}
    <RoomHistory games={games} count={room.historyCount||0} loading={historyLoading} locked={active} durable={room.durable===true}/>
    {confirmation&&<Confirmation title={t("Resign game?","হার মানবেন?")} body={t("Your opponent will win.","প্রতিপক্ষ জিতবেন।")}
      close={()=>ask(false)} yes={t("Resign","হার মানুন")} accept={()=>{ask(false);send("resign");}}/>}
  </div>;
  const player=(s:Color)=><Player side={s} active={!!room?.active&&game.turn()===s}
    name={room?.players[s]||color(s)} clock={room?.timing.minutes?room.clock:undefined}
    away={!!room?.active&&!room?.here[s]} history={history.slice(0,at)}
    badge={s===side?t("You","আপনি"):undefined}/>;
  return <Frame finished={!!room?.ended} flip={flip} rotate={()=>rotate(!flip)} panel={panel}
    tools={room?.moves.length?<Travel count={history.length} at={at} jump={i=>seek(i===history.length?null:i)}/>:<span className="ready-hint">{t("Unrated","রেটিংবিহীন")}</span>}>
    {player(flip?"w":"b")}
    <Board {...style} flip={flip} fen={view.fen()} last={history[at-1]} disabled={!active||past||!ready||waiting||game.turn()!==side} onPlay={onPlay}/>
    {player(flip?"b":"w")}
  </Frame>;
}
