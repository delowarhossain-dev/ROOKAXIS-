"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { Chess, SQUARES, type Square, type PieceSymbol, type Color } from "chess.js";
import { useReducedMotion } from "motion/react";
import { castledRook, type PlayMove, type Promotion, type Turn } from "@/lib/chess";
import { usePreferences } from "./Preferences";
import ChessPieceSvg from "./ChessPieceSvg";
import { Modal } from "./Common";
import type { makeTable, Projection, SceneState } from "@/lib/table";
import "./board.css";

const pieces:Record<PieceSymbol,[string,string]>={
  k:["king","রাজা"],q:["queen","মন্ত্রী"],n:["knight","ঘোড়া"],b:["bishop","হাতি"],r:["rook","নৌকা"],p:["pawn","বোড়ে"]
};
const symbol=(color:Color,piece:PieceSymbol)=>color==="w"?piece.toUpperCase():piece;
const choices:Promotion[]=["q","r","b","n"];
/** Optional rule source for chess variants. Standard games retain chess.js. */
export type BoardRules={
  moves:(square:Square)=>{from:Square;to:Square;promotion?:PieceSymbol}[];
  play:(from:Square,to:Square,promotion?:PieceSymbol)=>void;
  check:Square|null;
  promotions?:PieceSymbol[];
  targets?:Square[];
  chooseTarget?:(square:Square)=>void;
};
type Props={
  fen:string;
  onPlay?:PlayMove;
  disabled?:boolean;
  flip?:boolean;
  last?:Turn;
  hint?:Turn;
  show3d?:boolean;
  coordinates?:boolean;
  theme?:"sage"|"sand"|"slate"|"ink";
  label?:string;
  rules?:BoardRules;
};

type Touch = {
  id:number;from:Square;x:number;y:number;wasSelected:boolean;dragging:boolean;
};
type Table=Awaited<ReturnType<typeof makeTable>>;
function disposeTable(api:RefObject<Table|null>){
  const table=api.current;api.current=null;
  // Context loss can also break disposal; the Classic board must still render.
  try {table?.dispose();}catch{}
}

function TableView({state,api,ready,project}:{state:SceneState;api:RefObject<Table|null>;ready:(state:boolean|null)=>void;project:(p:Projection)=>void}){
  const root=useRef<HTMLCanvasElement>(null);
  const reduced=useReducedMotion();
  const frame=useRef(state);
  frame.current=state;
  useEffect(()=>{
    let live=true;
    const node=root.current!;
    const failed=()=>{if(live){disposeTable(api);ready(false);}};
    node.addEventListener("webglcontextlost",failed);
    import("@/lib/table").then(async m=>{
      if(!live)return;
      const table=await m.makeTable(node,project);
      if(!live){table.dispose();return;}
      api.current=table;
      table.update(frame.current,false);
      ready(true);
    }).catch(failed);
    return ()=>{
      live=false;node.removeEventListener("webglcontextlost",failed);
      disposeTable(api);
      ready(null);
    };
  },[ready,project,api]);
  useEffect(()=>{
    try {api.current?.update(frame.current,!reduced);}
    catch {
      // A lost renderer must not take the result screen or playable 2D board down.
      disposeTable(api);ready(false);
    }
  },[state,reduced,api,ready]);
  return <canvas ref={root} aria-hidden="true" className="table-models"/>;
}

export default function Board({fen,onPlay,disabled=false,flip=false,last,hint,coordinates=true,show3d=false,theme="sage",label,rules}:Props){
  const {t,cue}=usePreferences();
  const [selected,select]=useState<Square|null>(null);
  const [focus,setFocus]=useState<Square>("e2");
  const [held,setHeld]=useState<Square|null>(null);
  const [promote,setPromote]=useState<Turn|null>(null);
  const [live,ready]=useState<boolean|null>(null);
  const [projection,project]=useState<Projection>({});
  const [keyFocus,setKeyFocus]=useState(false);
  const table=useRef<Table|null>(null);
  const board=useRef<HTMLDivElement>(null);
  const touch=useRef<Touch|null>(null);
  const pointerSquare=useRef<Square|null>(null);
  const dragged=useRef(false);
  const ghost=useRef<HTMLDivElement>(null);
  const game=useMemo(()=>new Chess(fen,{skipValidation:!!rules}),[fen,!!rules]);
  const order=useMemo(()=>flip?[...SQUARES].reverse():SQUARES,[flip]);
  const active=Boolean((onPlay||rules)&&!disabled&&!promote);
  const movesFor=(square:Square)=>rules?rules.moves(square):game.moves({square,verbose:true});
  const legal=selected&&active?movesFor(selected):[];
  const check=rules?rules.check:game.isCheck()?game.findPiece({type:"k",color:game.turn()})[0]:null;
  function commit(from:Square,to:Square,promotion?:PieceSymbol){
    if(rules)rules.play(from,to,promotion);else onPlay?.(from,to,promotion as Promotion|undefined);
  }
  const is3d=show3d&&live===true;
  useEffect(()=>{
    select(null);setHeld(null);setPromote(null);touch.current=null;
    setFocus(flip?"e7":"e2");
  },[fen,disabled,flip,show3d]);

  function activate(sq:Square,from:Square|null=selected){
    if(!active)return;
    if(rules?.chooseTarget){rules.chooseTarget(sq);return;}
    if(from&&from!==sq){
      const move=movesFor(from).find(m=>m.to===sq);
      if(move){
        select(null);
        if(move.promotion){setPromote({from,to:sq});return;}
        commit(from,sq);
        return;
      }
    }
    const canSelect=game.get(sq)?.color===game.turn();
    if(from&&from!==sq&&!canSelect)cue("error");
    select(canSelect&&sq!==from?sq:null);
  }
  function down(e:PointerEvent<HTMLDivElement>){
    const sq=is3d?table.current?.pick(e.clientX,e.clientY,true):(e.target as HTMLElement).closest<HTMLButtonElement>("[data-square]")?.dataset.square as Square|undefined;
    pointerSquare.current=sq||null;dragged.current=false;setKeyFocus(false);
    if(!sq)return;
    // Chess960 represents castling as king onto its own rook. A legal target
    // takes priority over selecting that rook; consume the following click.
    if(active&&e.button===0&&e.isPrimary&&!rules?.chooseTarget&&selected&&selected!==sq&&game.get(sq)?.color===game.turn()&&legal.some(m=>m.to===sq)){
      pointerSquare.current=null;activate(sq);return;
    }
    if(rules?.chooseTarget)return;
    if(!active||e.button!==0||!e.isPrimary||game.get(sq)?.color!==game.turn())return;
    touch.current={id:e.pointerId,from:sq,x:e.clientX,y:e.clientY,wasSelected:sq===selected,dragging:false};
    e.currentTarget.setPointerCapture(e.pointerId);
    select(sq);setFocus(sq);
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const p=touch.current;
    if(!p||p.id!==e.pointerId)return;
    if(!p.dragging&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)return;
    if(!p.dragging){setHeld(p.from);p.dragging=true;}
    const rect=board.current!.getBoundingClientRect();
    ghost.current!.style.transform="translate3d("+(e.clientX-rect.left-rect.width/16)+"px,"+(e.clientY-rect.top-rect.width/16)+"px,0)";
  }
  function up(e:PointerEvent<HTMLDivElement>){
    const p=touch.current;
    if(!p||p.id!==e.pointerId)return;
    touch.current=null;setHeld(null);
    if(e.type!=="pointerup"){select(null);return;}
    if(!p.dragging){select(p.wasSelected?null:p.from);return;}
    dragged.current=true;
    if(is3d){const sq=table.current?.pick(e.clientX,e.clientY);if(sq)activate(sq,p.from);else select(null);return;}
    const rect=board.current!.getBoundingClientRect();
    const x=Math.floor((e.clientX-rect.left)*8/rect.width),y=Math.floor((e.clientY-rect.top)*8/rect.height);
    if(x<0||x>7||y<0||y>7){select(null);return;}
    activate(order[y*8+x],p.from);
  }
  function keyboard(e:KeyboardEvent,sq:Square){
    const i=order.indexOf(sq);
    if(e.key==="Escape"){if(selected)e.preventDefault();select(null);return;}
    const next:Record<string,number>={
      ArrowLeft:i%8?i-1:i,ArrowRight:i%8===7?i:i+1,ArrowUp:Math.max(i-8,i%8),ArrowDown:Math.min(i+8,56+i%8),
      Home:i-i%8,End:i-i%8+7
    };
    if(next[e.key]===undefined)return;
    e.preventDefault();
    const square=order[next[e.key]];
    setFocus(square);
    board.current?.querySelector<HTMLButtonElement>('[data-square="'+square+'"]')?.focus();
  }
  const ghostPiece=held?game.get(held):null;
  const castle=rules?undefined:castledRook(game,last);
  const boardName=label||t("Chessboard","দাবার বোর্ড");
  const targets=rules?.targets||legal.map(m=>m.to);
  const scene:SceneState={fen,flip,hold:held,last,castle,hint,selected,legal:targets,check:check||null,focus:active&&keyFocus?focus:null,theme,coordinates};
  return <div className={"board-shell palette-"+theme+(is3d?" in-3d":"")}>
    <div className={"chess-board"+(active?" interactive":"")+(held?" grabbing":"")} ref={board}
      role="group" aria-label={boardName} onPointerDown={down} onPointerUp={up} onPointerMove={move} onPointerCancel={up} onLostPointerCapture={up}
      onClick={e=>{const sq=pointerSquare.current;if(e.detail>0&&!dragged.current&&sq&&(rules?.chooseTarget||game.get(sq)?.color!==game.turn()))activate(sq);}}>
      {order.map((sq,i)=>{
        const piece=game.get(sq);
        const path=last?.to===sq?last:castle?.to===sq?castle:undefined;
        const source=path?order.indexOf(path.from):i;
        const own=piece?.color===game.turn();
        const target=targets.includes(sq);
        const isLight=(Math.floor(i/8)+i%8)%2===0;
        const cls=["tile",isLight?"pale":"deep",sq===last?.from||sq===last?.to?"previous":"",sq===hint?.from||sq===hint?.to?"marked":"",
          check===sq?"checked":"",selected===sq?"chosen":"",target?piece?"take":"destination":"",own?"own":"",sq===held?"source":""].filter(Boolean).join(" ");
        const name=(piece?(piece.color==="w"?t("White ","সাদা "):t("Black ","কালো "))+t(...pieces[piece.type]):t("Empty","খালি"))+" "+sq;
        return <button type="button" className={cls} key={sq} data-square={sq} tabIndex={focus===sq&&active?0:-1}
          aria-pressed={selected===sq} aria-disabled={!active} aria-label={name+(target?t(", legal move",", বৈধ চাল"):"")}
          style={is3d?projection[sq]:undefined}
          onKeyDown={e=>{setKeyFocus(true);keyboard(e,sq);}} onFocus={e=>{setFocus(sq);setKeyFocus(e.currentTarget.matches(":focus-visible"));}} onBlur={()=>setKeyFocus(false)}
          onClick={e=>{if(e.detail===0)activate(sq);}}>
          {coordinates&&i%8===0&&<small className="rank">{sq[1]}</small>}
          {coordinates&&i>=56&&<small className="file">{sq[0]}</small>}
          {piece&&<span className={"stone"+(path?" arrives":"")+(path&&castle?(path===castle?" castle-rook":" castle-king"):"")} key={symbol(piece.color,piece.type)+String(path?.from)}
            style={path?{"--sx":(source%8-i%8)*100+"%","--sy":(Math.floor(source/8)-Math.floor(i/8))*100+"%"} as React.CSSProperties:undefined}>
            <ChessPieceSvg piece={symbol(piece.color,piece.type)}/>
          </span>}
        </button>;
      })}
      {show3d&&<TableView state={scene} api={table} ready={ready} project={project}/>}
      <div className="drag-piece" ref={ghost} aria-hidden="true">
        {ghostPiece&&<ChessPieceSvg piece={symbol(ghostPiece.color,ghostPiece.type)}/>}
      </div>
    </div>
    {show3d&&live!==true&&<span className="board-loading" role="status" data-fallback={live===false}>{live===false?t("3D unavailable · 2D active","৩ডি চালু হয়নি · ২ডি চলছে"):t("Loading pieces…","ঘুঁটি লোড হচ্ছে…")}</span>}
    {promote&&<Modal title={t("Promote your pawn","বোড়েকে কী বানাবেন?")} onClose={()=>setPromote(null)}>
      <div className="promotion">{(rules?.promotions||choices).map(piece=><button key={piece} type="button"
        onClick={()=>{setPromote(null);commit(promote.from,promote.to,piece);}}>
        <ChessPieceSvg piece={symbol(game.turn(),piece)}/>{t(...pieces[piece])}
      </button>)}</div>
    </Modal>}
  </div>;
}
