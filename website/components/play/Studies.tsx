"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, Download, GitBranch, Plus, Trash2, Upload } from "lucide-react";
import { Chess, DEFAULT_POSITION, replay, soundFor, type PlayMove } from "@/lib/chess";
import { chapterFromText, editorFen, forkChapter, newNotebook, notebookPgn, validateEditorFen, validateNotebook, type Chapter, type Notebook } from "@/lib/notebooks";
import { readStore, writeStore } from "@/lib/storage";
import Board from "../Board";
import ChessPieceSvg from "../ChessPieceSvg";
import { Modal } from "../Common";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Confirmation, Frame, Moves, Travel } from "./controls";
import { saveText } from "@/lib/download";
import "./platform.css";

const original=newNotebook(0);
function StudyTitle({value,label,fallback,rename}:{value:string;label:string;fallback:string;rename:(value:string)=>void}){
  const [draft,setDraft]=useState(value);
  useEffect(()=>setDraft(value),[value]);
  return <label className="desk-input study-name">{label}<input maxLength={100} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}} onBlur={()=>{const next=draft.trim()||fallback;setDraft(next);if(next!==value)rename(next);}}/></label>;
}
function editorBoard(fen:string){const result:Record<string,string>={};for(const p of new Chess(fen).board().flat())if(p)result[p.square]=p.color==="w"?p.type.toUpperCase():p.type;return result;}
function PositionEditor({initial,close,accept}:{initial:string;close:()=>void;accept:(fen:string)=>void}){
  const {t}=usePreferences();
  const [board,set]=useState(()=>editorBoard(initial)),[piece,choose]=useState("K"),[turn,side]=useState<"w"|"b">(initial.split(" ")[1] as "w"|"b");
  const [rights,castles]=useState(initial.split(" ")[2].replace("-","")),[ep,enPassant]=useState(initial.split(" ")[3]),[error,fail]=useState("");
  const fen=editorFen(board,turn,rights,ep);
  return <Modal title={t("Position editor","অবস্থান সম্পাদক")} onClose={close}><div className="desk-dialog">
    <p>{t("Choose a piece, then click a square. Use the eraser to clear a square.","ঘুঁটি বেছে ঘরে ক্লিক করুন। মুছতে ইরেজার বাছুন।")}</p>
    <div className="editor-palette" role="group" aria-label={t("Pieces","ঘুঁটি")}>{"KQRBNPkqrbnp".split("").map(p=><button key={p} type="button" aria-label={p} aria-pressed={piece===p} onClick={()=>choose(p)}><ChessPieceSvg piece={p} size={32}/></button>)}<button aria-label={t("Eraser","ইরেজার")} aria-pressed={piece===""} onClick={()=>choose("")}><Trash2 size={20}/></button></div>
    <div className="position-editor" role="group" aria-label={t("Editable chessboard","সম্পাদনাযোগ্য বোর্ড")}>{Array.from({length:64},(_,i)=>{const sq="abcdefgh"[i%8]+(8-Math.floor(i/8));return <button type="button" key={sq} className={(Math.floor(i/8)+i%8)%2?"dark":"light"} aria-label={sq+" "+(board[sq]||t("Empty","খালি"))} onClick={()=>set({...board,[sq]:piece})}>{board[sq]&&<ChessPieceSvg piece={board[sq]}/>}<small>{sq}</small></button>;})}</div>
    <div className="desk-pair"><button className="desk-button" onClick={()=>{set({});castles("");enPassant("-");}}>{t("Clear board","বোর্ড খালি")}</button><button className="desk-button" onClick={()=>{set(editorBoard(DEFAULT_POSITION));side("w");castles("KQkq");enPassant("-");}}>{t("Starting position","শুরুর অবস্থান")}</button></div>
    <div className="editor-options"><label>{t("Turn","চাল")}<select value={turn} onChange={e=>side(e.target.value as "w"|"b")}><option value="w">{t("White","সাদা")}</option><option value="b">{t("Black","কালো")}</option></select></label><label>{t("En passant","এন পাসঁ")}<input value={ep} maxLength={2} onChange={e=>enPassant(e.target.value)} placeholder="-"/></label></div>
    <fieldset className="editor-castles"><legend>{t("Castling rights","ক্যাসলের অধিকার")}</legend>{["K","Q","k","q"].map(r=><label key={r}><input type="checkbox" checked={rights.includes(r)} onChange={e=>castles("KQkq".split("").filter(v=>v===r?e.target.checked:rights.includes(v)).join(""))}/>{r==="K"?t("White O-O","সাদা O-O"):r==="Q"?t("White O-O-O","সাদা O-O-O"):r==="k"?t("Black O-O","কালো O-O"):t("Black O-O-O","কালো O-O-O")}</label>)}</fieldset>
    <code className="position-fen">{fen}</code>{error&&<p className="mistake" role="alert">{error}</p>}
    <button className="desk-button highlight" onClick={()=>{try{accept(validateEditorFen(fen));}catch{fail(t("Invalid position. Check kings, pawns, side to move, castling and en passant.","অবস্থানটি অবৈধ। রাজা, বোড়ে, কার চাল, ক্যাসল ও এন পাসঁ যাচাই করুন।"));}}}>{t("Use this position","এই অবস্থান নিন")}</button>
  </div></Modal>;
}

export default function Studies(){
  const {t,cue}=usePreferences(),{style,look,notice}=useDesk();
  const [books,setBooks]=useState<Notebook[]>([original]),[selected,select]=useState(original.id),[chapterId,choose]=useState(original.chapters[0].id),[at,seek]=useState(0),[flip,rotate]=useState(false),[ready,markReady]=useState(false);
  const [dialog,show]=useState<"import"|"editor"|"delete"|null>(null),[raw,edit]=useState(""),[title,setTitle]=useState(""),[error,fail]=useState("");
  useEffect(()=>{try{const saved=readStore<unknown>("notebooks",null);if(Array.isArray(saved)&&saved.length&&saved.length<=12){const valid=saved.map(validateNotebook);if(new Set(valid.map(n=>n.id)).size!==valid.length)throw Error();setBooks(valid);select(valid[0].id);choose(valid[0].chapters[0].id);}}catch{notice(t("The saved studies could not be restored.","সেভ করা স্টাডি ফেরানো যায়নি।"));}markReady(true);},[]);
  useEffect(()=>{if(ready&&!writeStore("notebooks",books))notice(t("Could not save. Export your studies.","সেভ হয়নি। স্টাডি এক্সপোর্ট করুন।"));},[books,ready]);
  const book=books.find(b=>b.id===selected)||books[0],chapter=book.chapters.find(c=>c.id===chapterId)||book.chapters[0];
  const count=Math.min(at,chapter.moves.length),game=useMemo(()=>replay(chapter.start,chapter.moves),[chapter.start,chapter.moves]),view=useMemo(()=>replay(chapter.start,chapter.moves,count),[chapter.start,chapter.moves,count]),history=game.history({verbose:true});
  function updateBook(next:Notebook){setBooks(old=>old.map(b=>b.id===book.id?{...next,updated:Date.now()}:b));}
  function updateChapter(next:Chapter){updateBook({...book,chapters:book.chapters.map(c=>c.id===chapter.id?next:c)});}
  function addChapter(next:Chapter){if(book.chapters.length>=24){notice(t("A notebook holds up to 24 chapters.","একটি স্টাডিতে সর্বোচ্চ ২৪ অধ্যায়।"));return false;}updateBook({...book,chapters:[...book.chapters,next]});choose(next.id);seek(next.moves.length);return true;}
  const onPlay:PlayMove=(from,to,promotion)=>{
    if(chapter.moves.length>=500){notice(t("Chapter limit reached. Start another chapter.","অধ্যায়ের সীমা শেষ। নতুন অধ্যায় নিন।"));return;}
    try{const move=view.move({from,to,promotion});cue(soundFor(move));if(count<chapter.moves.length){const branch=forkChapter(chapter,count,"chapter-"+Date.now());addChapter({...branch,moves:[...branch.moves,move.lan]});}else{updateChapter({...chapter,moves:[...chapter.moves,move.lan]});seek(count+1);}}catch{}
  };
  function importText(){try{const next=chapterFromText(raw,title,"chapter-"+Date.now());if(addChapter(next)){show(null);fail("");}}catch{fail(t("Enter one valid standard chess PGN or FEN (up to 500 plies).","একটি বৈধ স্ট্যান্ডার্ড দাবার PGN বা FEN দিন (সর্বোচ্চ ৫০০ চালাংশ)।"));}}
  async function load(file?:File){if(!file)return;try{if(file.size>1500000)throw Error();const next=validateNotebook(JSON.parse(await file.text()));if(books.length>=12&&!books.some(b=>b.id===next.id))throw Error();setBooks(old=>[...old.filter(b=>b.id!==next.id),next]);select(next.id);choose(next.chapters[0].id);seek(0);notice(t("Notebook imported.","স্টাডি ইমপোর্ট হয়েছে।"));}catch{notice(t("Invalid notebook, or the 12-notebook limit was reached.","স্টাডিটি বৈধ নয় অথবা ১২টির সীমা শেষ।"));}}
  const panel=<div className="training study-panel">
    <div className="desk-line"><span className="label">{t("Study notebooks","স্টাডি খাতা")}</span><BookOpen size={18}/></div>
    <div className="study-selector"><select aria-label={t("Notebook","স্টাডি")} value={book.id} onChange={e=>{const next=books.find(b=>b.id===e.target.value)!;select(next.id);choose(next.chapters[0].id);seek(0);}}>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select><button className="desk-tool" aria-label={t("New notebook","নতুন স্টাডি")} disabled={books.length>=12} onClick={()=>{const next=newNotebook();setBooks([...books,next]);select(next.id);choose(next.chapters[0].id);seek(0);}}><Plus size={20}/></button><button className="desk-tool" aria-label={t("Delete notebook","স্টাডি মুছুন")} onClick={()=>show("delete")}><Trash2 size={17}/></button></div>
    <StudyTitle key={book.id} label={t("Notebook title","স্টাডির নাম")} value={book.title} fallback={t("Untitled study","নামহীন স্টাডি")} rename={title=>updateBook({...book,title})}/>
    <div className="chapter-list">{book.chapters.map((c,i)=><button key={c.id} aria-current={chapter.id===c.id?"step":undefined} onClick={()=>{choose(c.id);seek(0);}}><span>{String(i+1).padStart(2,"0")}</span>{c.title}<small>{c.moves.length}</small></button>)}</div>
    <div className="desk-pair"><button className="desk-button" disabled={book.chapters.length>=24} onClick={()=>{edit("");setTitle("");fail("");show("import");}}><Plus size={16}/>{t("Chapter","অধ্যায়")}</button><button className="desk-button" disabled={book.chapters.length>=24} onClick={()=>show("editor")}>{t("Board editor","বোর্ড সম্পাদক")}</button></div>
    <StudyTitle key={chapter.id} label={t("Chapter title","অধ্যায়ের নাম")} value={chapter.title} fallback={t("Untitled chapter","নামহীন অধ্যায়")} rename={title=>updateChapter({...chapter,title})}/>
    <Moves history={history} at={count} jump={seek}/>
    <label className="desk-input">{t("Comment on this position","এই অবস্থানের মন্তব্য")}<textarea rows={3} maxLength={2000} value={chapter.comments[count]||""} placeholder={t("Plans, ideas, questions…","পরিকল্পনা, ধারণা, প্রশ্ন…")} onChange={e=>{const comments={...chapter.comments};if(e.target.value)comments[count]=e.target.value;else delete comments[count];updateChapter({...chapter,comments});}}/></label>
    <div className="desk-pair"><button className="desk-button" disabled={book.chapters.length>=24} onClick={()=>addChapter(forkChapter(chapter,count,"chapter-"+Date.now()))}><GitBranch size={16}/>{t("Fork here","এখান থেকে শাখা")}</button><button className="desk-button" onClick={()=>look({id:chapter.id,kind:"study",start:chapter.start,moves:chapter.moves,date:book.updated,white:book.title,black:chapter.title,ended:null},count)}>{t("Engine analysis","ইঞ্জিন বিশ্লেষণ")}<ArrowUpRight size={16}/></button></div>
    <details className="study-export"><summary>{t("Import & export","ইমপোর্ট ও এক্সপোর্ট")}</summary><div className="desk-pair"><button className="desk-button" onClick={()=>saveText(JSON.stringify(book,null,2),"rookaxis-study.json")}><Download size={15}/>JSON</button><button className="desk-button" onClick={()=>saveText(notebookPgn(book),"rookaxis-study.pgn","application/x-chess-pgn")}>PGN</button><label className="desk-button file-select"><Upload size={15}/>JSON<input type="file" accept=".json" onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/></label></div></details>
    <p className="desk-note">{t("Saved on this device. Playing from an earlier move creates a new chapter and preserves your main line. JSON keeps all comments.","এই ডিভাইসে সেভ হয়। আগের অবস্থান থেকে চাল দিলে মূল লাইন রেখে নতুন অধ্যায় হয়। JSON-এ সব মন্তব্য থাকে।")}</p>
  </div>;
  return <><Frame flip={flip} rotate={()=>rotate(!flip)} panel={panel} tools={<Travel at={count} count={chapter.moves.length} jump={seek}/>}><div className="study-board-title"><span className="label">{t("Free exploration","স্বাধীন অনুশীলন")}</span><strong>{chapter.title}</strong></div><Board fen={view.fen()} onPlay={onPlay} flip={flip} {...style} last={history[count-1]}/><div className="study-board-note">{chapter.comments[count]||t("Make a move. Follow an idea.","চাল দিন। ভাবনার পথে এগোন।")}</div></Frame>
    {dialog==="editor"&&<PositionEditor initial={view.fen()} close={()=>show(null)} accept={fen=>{if(addChapter({id:"chapter-"+Date.now(),title:t("Edited position","সম্পাদিত অবস্থান"),start:fen,moves:[],comments:{}}))show(null);}}/>}
    {dialog==="delete"&&<Confirmation title={t("Delete this notebook?","এই স্টাডি মুছবেন?")} body={t("All its chapters and comments will be removed from this device. Export a copy first if you need it.","এই ডিভাইস থেকে সব অধ্যায় ও মন্তব্য মুছে যাবে। দরকার হলে আগে এক্সপোর্ট করুন।")} yes={t("Delete notebook","স্টাডি মুছুন")} close={()=>show(null)} accept={()=>{const left=books.filter(b=>b.id!==book.id);if(!left.length)left.push(newNotebook());setBooks(left);select(left[0].id);choose(left[0].chapters[0].id);seek(0);show(null);}}/>}
    {dialog==="import"&&<Modal title={t("Add a chapter","অধ্যায় যোগ করুন")} onClose={()=>show(null)}><div className="desk-dialog"><label className="desk-input">{t("Title","শিরোনাম")}<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label><label className="desk-input">PGN / FEN<textarea rows={6} value={raw} onChange={e=>edit(e.target.value)} spellCheck={false} placeholder={DEFAULT_POSITION}/></label><p>{t("One standard game or position. JSON notebook import is under Import & export.","একটি স্ট্যান্ডার্ড খেলা অথবা অবস্থান। JSON স্টাডি নিতে ইমপোর্ট ও এক্সপোর্ট দেখুন।")}</p>{error&&<p className="mistake" role="alert">{error}</p>}<div className="desk-pair"><button className="desk-button" onClick={()=>{if(addChapter({id:"chapter-"+Date.now(),title:title.trim()||t("New chapter","নতুন অধ্যায়"),start:DEFAULT_POSITION,moves:[],comments:{}}))show(null);}}>{t("Empty chapter","খালি অধ্যায়")}</button><button className="desk-button highlight" onClick={importText}>{t("Import chapter","অধ্যায় ইমপোর্ট")}</button></div></div></Modal>}
  </>;
}
