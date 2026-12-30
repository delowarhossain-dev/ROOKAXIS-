"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowRight, Flag, Handshake, RotateCcw, Undo2, Upload } from "lucide-react";
import { makeFen } from "chessops/fen";
import type { Move as VariantMove } from "chessops/types";
import { drawingFen, initialVariant, isNormal, makeSquare, makeUci, parseSquare, playVariant, readVariant, replayVariant, validateVariantGame, variantFen, variantMoves, variantOutcome, variantPgn, variants, type Role, type Variant, type VariantGame } from "@/lib/variants";
import type { PieceSymbol, Square } from "@/lib/chess";
import { readStore, writeStore } from "@/lib/storage";
import { saveText } from "@/lib/download";
import Board, { type BoardRules } from "../Board";
import ChessPieceSvg from "../ChessPieceSvg";
import { Modal, CopyButton } from "../Common";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Confirmation, Frame, GameResult, Player, Travel } from "./controls";
import "./platform.css";

function fresh(id:Variant,index=518):VariantGame{return {v:1,id,start:variantFen(initialVariant(id,index)),moves:[],date:Date.now()};}
const roles:[Role,PieceSymbol][]=[["pawn","p"],["knight","n"],["bishop","b"],["rook","r"],["queen","q"]];

export default function Variants(){
  const {t,cue}=usePreferences(),{style,notice,navigate}=useDesk();
  const [record,setRecord]=useState<VariantGame>(()=>({v:1,id:"kingofthehill",start:variantFen(initialVariant("kingofthehill")),moves:[],date:0}));
  const [id,select]=useState<Variant>("kingofthehill"),[index,seed]=useState(518),[at,seek]=useState<number|null>(null),[flip,rotate]=useState(false);
  const [drop,pick]=useState<Role|null>(null),[dialog,show]=useState(false),[fen,edit]=useState(""),[error,fail]=useState("");
  const [confirmation,confirm]=useState<"new"|"resign"|"draw"|null>(null),[ready,markReady]=useState(false);
  useEffect(()=>{
    try {const stored=readStore<unknown>("variant",null);if(stored){const game=validateVariantGame(stored);setRecord(game);select(game.id);}}
    catch {notice(t("The saved variant game could not be restored.","সংরক্ষিত ভ্যারিয়েন্ট খেলা ফেরানো যায়নি।"));}
    markReady(true);
  },[]);
  useEffect(()=>{if(ready&&!writeStore("variant",record))notice(t("Storage is full. Export your game to keep it.","স্টোরেজ পূর্ণ। খেলা রাখতে এক্সপোর্ট করুন।"));},[record,ready]);
  const full=useMemo(()=>replayVariant(record),[record]);
  const count=at===null?record.moves.length:Math.min(at,record.moves.length);
  const {pos}=useMemo(()=>count===record.moves.length?full:replayVariant(record,count),[record,count,full]);
  const end=record.resigned?{winner:record.resigned==="white"?"black":"white",reason:"resign"}:record.agreed?{winner:undefined,reason:"agreed"}:variantOutcome(full.pos,full.keys);
  const past=count!==record.moves.length,meta=variants.find(v=>v.id===record.id)!;
  const lastUci=record.moves[count-1],last=lastUci&&/^[a-h]/.test(lastUci)?{from:lastUci.slice(0,2) as Square,to:lastUci.slice(2,4) as Square}:undefined;
  function play(move:VariantMove){
    if(end||past)return;
    try {const played=playVariant(full.pos,makeUci(move));setRecord({...record,moves:[...record.moves,played.uci]});pick(null);cue(played.pos.isEnd()?"success":played.pos.isCheck()?"check":"move");}
    catch {notice(t("That move is not legal in this variant.","এই ভ্যারিয়েন্টে চালটি বৈধ নয়।"));cue("error");}
  }
  const targets=drop?[...pos.dropDests()].filter(to=>pos.isLegal({role:drop,to})).map(makeSquare):undefined;
  const king=pos.board.kingOf(pos.turn);
  const rules:BoardRules={
    moves:from=>variantMoves(pos,from),check:pos.isCheck()&&king!==undefined?makeSquare(king):null,
    promotions:record.id==="antichess"?["q","r","b","n","k"]:undefined,
    play:(from,to,promotion)=>play({from:parseSquare(from),to:parseSquare(to),...(promotion?{promotion:({q:"queen",r:"rook",n:"knight",b:"bishop",k:"king",p:"pawn"} as const)[promotion]}:{})}),
    targets,chooseTarget:drop?sq=>{if(targets?.includes(sq))play({role:drop,to:parseSquare(sq)});else {cue("error");notice(t("Choose one of the highlighted empty squares.","চিহ্নিত খালি ঘর বাছুন।"));}}:undefined
  };
  function start(){setRecord(fresh(id,index));seek(null);pick(null);confirm(null);cue("open");}
  const change=(game:VariantGame)=>{setRecord(game);select(game.id);seek(null);pick(null);show(false);fail("");};
  async function importFile(file?:File){
    if(!file)return;
    if(file.size>250000){fail(t("The file is too large.","ফাইলটি বেশি বড়।"));return;}
    try{change(validateVariantGame(JSON.parse(await file.text())));}catch {fail(t("This is not a valid Rookaxis variant save.","এটি বৈধ Rookaxis ভ্যারিয়েন্ট সেভ নয়।"));}
  }
  const player=(color:"w"|"b")=><Player side={color} name={color==="w"?t("White","সাদা"):t("Black","কালো")} active={!end&&!past&&(pos.turn==="white")===(color==="w")}
    badge={pos.remainingChecks?t("Checks ","চেক ")+(3-pos.remainingChecks[color==="w"?"white":"black"])+" / 3":record.id==="horde"&&color==="w"?t("Pawn horde","বোড়ের বাহিনী"):undefined}/>;
  const panel=<div className="training variant-panel">
    <div className="desk-line"><span className="label">{t("Variant studio","ভ্যারিয়েন্ট স্টুডিও")}</span><span className="local-badge">{t("Local · 2 players","লোকাল · ২ জন")}</span></div>
    <div className="training-title"><h2>{t(...meta.name)}<em>.</em></h2><p>{t(...meta.rule)}</p></div>
    <div className="variant-picker">{variants.map(v=><button key={v.id} type="button" aria-pressed={id===v.id} onClick={()=>select(v.id)}><i>{v.mark}</i><span>{t(...v.name)}</span></button>)}</div>
    {id==="chess960"&&<label className="desk-input">{t("Starting position (0–959)","শুরুর অবস্থান (০–৯৫৯)")}<input type="number" min={0} max={959} value={index} onChange={e=>seed(Number(e.target.value))}/></label>}
    <button className="desk-button highlight" disabled={id==="chess960"&&(!Number.isInteger(index)||index<0||index>959)} onClick={()=>record.moves.length&&!end?confirm("new"):start()}>{t("Start ","শুরু করুন · ")}{t(...variants.find(v=>v.id===id)!.name)}<ArrowRight size={16}/></button>
    {record.id==="crazyhouse"&&pos.pockets&&<div className="variant-reserves">
      <span className="label">{t("Reserve · select a piece, then a square","রিজার্ভ · ঘুঁটি বেছে ঘরে ক্লিক করুন")}</span>
      {(["white","black"] as const).map(side=><div key={side} className="pocket-row" aria-label={side+" reserve"}><span>{side==="white"?t("White","সাদা"):t("Black","কালো")}</span>{roles.map(([role,symbol])=><button key={role} disabled={past||!!end||pos.turn!==side||!pos.pockets![side][role]} aria-pressed={pos.turn===side&&drop===role} aria-label={side+" "+role+" reserve "+pos.pockets![side][role]} onClick={()=>pick(drop===role?null:role)}><ChessPieceSvg piece={side==="white"?symbol.toUpperCase():symbol} size={28}/><b>{pos.pockets![side][role]}</b></button>)}</div>)}
      {drop&&<button className="slim-link" onClick={()=>pick(null)}>{t("Cancel drop","বসানো বাতিল")}</button>}
    </div>}
    {end&&<GameResult id={record.id+"-"+record.date} white={t("White","সাদা")} black={t("Black","কালো")} plies={record.moves.length} result={{
      title:end.winner==="white"?t("White wins","সাদার জয়"):end.winner==="black"?t("Black wins","কালোর জয়"):t("Draw","ড্র"),
      score:end.winner==="white"?"1–0":end.winner==="black"?"0–1":"½–½",
      description:end.reason==="goal"?t("Variant objective reached","ভ্যারিয়েন্টের লক্ষ্য পূর্ণ"):end.reason==="mate"?t("Checkmate","কিস্তিমাত"):end.reason==="resign"?t("Resignation","হার মেনে নিয়েছেন"):end.reason==="agreed"?t("By agreement","সম্মতিতে"):end.reason==="repetition"?t("Threefold repetition","একই অবস্থান তিনবার"):end.reason==="fifty"?t("Fifty-move rule","পঞ্চাশ চালের নিয়ম"):end.reason==="material"?t("Insufficient material","পর্যাপ্ত ঘুঁটি নেই"):t("Stalemate","স্টেলমেট")
    }}>
      <button className="desk-button highlight" onClick={start}>{t("Play again","আবার খেলুন")}</button>
      <button className="desk-button" onClick={()=>saveText(variantPgn(record),"rookaxis-"+record.id+".pgn","application/x-chess-pgn")}><ArrowDownToLine size={16}/>{t("Download PGN","PGN ডাউনলোড")}</button>
    </GameResult>}
    <div className="variant-moves" lang="en" aria-label={t("Moves","চাল")}>{full.sans.map((san,i)=><button key={i} aria-current={count===i+1?"step":undefined} onClick={()=>{seek(i+1);pick(null);}}><small>{i%2===0?(Math.floor(i/2)+1)+".":"…"}</small>{san}</button>)}</div>
    {past&&<button className="desk-button highlight" onClick={()=>{seek(null);pick(null);}}>{t("Return to game","খেলায় ফিরুন")}</button>}
    <div className="desk-pair"><button className="desk-button" disabled={!record.moves.length} onClick={()=>{setRecord({...record,moves:record.moves.slice(0,-1),resigned:undefined,agreed:undefined});seek(null);pick(null);}}><Undo2 size={16}/>{t("Undo","ফিরিয়ে নিন")}</button><button className="desk-button" onClick={()=>{edit(variantFen(pos));show(true);fail("");}}><Upload size={16}/>FEN / JSON</button></div>
    <div className="game-actions"><button disabled={!!end} onClick={()=>confirm("resign")}><Flag size={15}/>{t("Resign","হার মানুন")}</button><button disabled={!!end} onClick={()=>confirm("draw")}><Handshake size={15}/>{t("Agree draw","সম্মত ড্র")}</button><button onClick={()=>saveText(variantPgn(record),"rookaxis-"+record.id+".pgn","application/x-chess-pgn")}><ArrowDownToLine size={15}/>PGN</button></div>
    <p className="desk-note">{t("Saved on this device. Pass the board between two players. Standard online games are in Online.","এই ডিভাইসে সেভ থাকে। দুই খেলোয়াড় পালা করে খেলুন। স্ট্যান্ডার্ড অনলাইন খেলা Online-এ।")} <button className="slim-link" onClick={()=>navigate("online")}>{t("Online","অনলাইন")} ↗</button></p>
  </div>;
  return <><Frame flip={flip} rotate={()=>rotate(!flip)} panel={panel} tools={<Travel at={count} count={record.moves.length} jump={n=>{seek(n);pick(null);}}/>} finished={!!end}>
    {player(flip?"w":"b")}<Board fen={drawingFen(pos)} rules={rules} disabled={!!end||past} {...style} flip={flip} last={last} label={t(...meta.name)+t(" board"," বোর্ড")}/>{player(flip?"b":"w")}
  </Frame>
  {confirmation&&<Confirmation title={confirmation==="new"?t("Start a new variant?","নতুন ভ্যারিয়েন্ট শুরু করবেন?"):confirmation==="resign"?t("Resign this game?","এই খেলায় হার মানবেন?"):t("Both players agree to a draw?","দুই পক্ষই ড্র মানছেন?")}
    body={confirmation==="new"?t("Export your current game first if you want to keep it.","আগের খেলা রাখতে চাইলে আগে এক্সপোর্ট করুন।"):t("This action ends the current game. You can still replay or export it.","এতে খেলা শেষ হবে। পরে চাল দেখতে ও এক্সপোর্ট করতে পারবেন।")}
    yes={t("Confirm","নিশ্চিত করুন")} close={()=>confirm(null)} accept={()=>{if(confirmation==="new")start();else{setRecord({...record,...(confirmation==="resign"?{resigned:full.pos.turn}:{agreed:true})});confirm(null);}}}/>}
  {dialog&&<Modal title={t("Variant position & save","ভ্যারিয়েন্ট অবস্থান ও সেভ")} onClose={()=>show(false)}><div className="desk-dialog">
    <p>{t("A FEN uses the selected variant’s rules. JSON restores the whole game. Loading replaces this game.","FEN বাছা ভ্যারিয়েন্টের নিয়মে লোড হবে। JSON পুরো খেলা ফেরাবে। লোড করলে বর্তমান খেলা বদলাবে।")}</p>
    <label className="desk-input">FEN<textarea value={fen} onChange={e=>edit(e.target.value)} spellCheck={false}/></label><CopyButton text={makeFen(pos.toSetup())} label={t("Copy current FEN","বর্তমান FEN কপি")}/>
    <button className="desk-button highlight" onClick={()=>{try{const pos=readVariant(id,fen.trim());change({v:1,id,start:variantFen(pos),moves:[],date:Date.now()});}catch{fail(t("This position is not valid for the selected variant.","বাছা ভ্যারিয়েন্টের জন্য অবস্থানটি বৈধ নয়।"));}}}>{t("Load position","অবস্থান লোড")}</button>
    <div className="desk-pair"><button className="desk-button" onClick={()=>saveText(JSON.stringify(record,null,2),"rookaxis-variant.json")}>{t("Export game","খেলা এক্সপোর্ট")}</button><label className="desk-button file-select">{t("Import game","খেলা ইমপোর্ট")}<input type="file" accept=".json,application/json" onChange={e=>{void importFile(e.target.files?.[0]);e.target.value="";}}/></label></div>
    {error&&<p className="mistake" role="alert">{error}</p>}
  </div></Modal>}
  </>;
}
