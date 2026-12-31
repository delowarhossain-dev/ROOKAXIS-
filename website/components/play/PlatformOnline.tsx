"use client";
import { useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { ArrowRight,Check,Flag,Handshake,Link2,LoaderCircle,Radio,ShieldCheck,Users } from 'lucide-react';
import { isPagesPreview,platformApi,platformPath,type PlatformSession,type PlatformGame } from '@/lib/platform';
import { DEFAULT_POSITION,exportPgn,formatClock,replay,soundFor,type PlayMove,type Square } from '@/lib/chess';
import { saveText } from '@/lib/download';
import type { RecordGame } from '@/lib/match';
import { saveGame } from '@/lib/storage';
import { collectFinishes, FINISH_TRAINING } from '@/lib/finish-practice';
import Board from '../Board';
import { usePreferences } from '../Preferences';
import { useDesk } from './DeskContext';
import { Confirmation,Frame,GameFilmActions,GameResult,PgnButton } from './controls';
import PlatformAccount from './PlatformAccount';
import PlatformSafety from './PlatformSafety';
import Online from './Online';
import './platform-online.css';

type Archive={id:string;control:string;rated:boolean;status:string;whiteName:string;blackName:string;createdAt:string;result:{winner:string|null;reason:string}|null};
type ArchivePage={items:Archive[];nextCursor:string|null};
type Envelope={type:string;seq:number;id?:string;payload:PlatformGame&{message?:string}};
export default function PlatformOnline(){
  const {t,cue}=usePreferences(),{style,protect,look,navigate,notice,releaseFinishedGame}=useDesk();
  const [available,setAvailable]=useState<boolean|null>(null),[legacy,setLegacy]=useState(false),[shared,setShared]=useState<string|null>(null),[session,setSession]=useState<PlatformSession|null>(null);
  const [control,setControl]=useState('3+2'),[rated,setRated]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[invite,setInvite]=useState('');
  const [gameId,setGameId]=useState(''),[game,setGame]=useState<PlatformGame|null>(null),[seq,setSeq]=useState(0),[connection,setConnection]=useState('connecting'),[pending,setPending]=useState(false),[confirm,setConfirm]=useState(false),[flip,setFlip]=useState(false),[tick,setTick]=useState(0),[archive,setArchive]=useState<Archive[]>([]);
  const [preview,setPreview]=useState(false);
  const [healthAttempt,retryHealth]=useState(0);
  const [nextCursor,setNextCursor]=useState<string|null>(null),[archiveLoading,setArchiveLoading]=useState(false),[archiveError,setArchiveError]=useState(''),[archiveAttempt,retryArchive]=useState(0);
  const archiveEpoch=useRef(0);
  const socket=useRef<WebSocket|null>(null),gameRef=useRef<PlatformGame|null>(null),sequence=useRef(0),received=useRef(0),pendingId=useRef<string|null>(null),currentUser=useRef(''),sound=useRef(cue);sound.current=cue;
  useEffect(()=>{const p=new URLSearchParams(location.search);setLegacy(p.has('room')||p.has('watch'));setShared(p.get('challenge'));},[]);
  useEffect(()=>{if(!pending)return;const timer=setTimeout(()=>{setError(t('Confirmation timed out. Reconnecting to restore the committed position.','চালের নিশ্চয়তা আসেনি। সংরক্ষিত অবস্থান ফিরিয়ে আনতে reconnect হচ্ছে।'));socket.current?.close();setPending(false);pendingId.current=null;},7000);return()=>clearTimeout(timer);},[pending,t]);
  const refresh=useCallback(async()=>{
    try{const me=await platformApi<PlatformSession|null>('/api/v1/me');setSession(me);currentUser.current=me?.user.id??'';if(me?.activeGameId)setGameId(me.activeGameId);else if(me?.matchmaking){setGameId('');setGame(null);gameRef.current=null;}}
    catch{setSession(null);currentUser.current='';}
  },[]);
  useEffect(()=>{if(isPagesPreview()){setPreview(true);setAvailable(false);return;}let alive=true;setAvailable(null);void platformApi('/api/v1/health').then(()=>{if(alive){setAvailable(true);void refresh();}}).catch(()=>{if(alive)setAvailable(false);});return()=>{alive=false;};},[refresh,healthAttempt]);
  useEffect(()=>{if(!available||legacy)return;const id=setInterval(()=>void refresh(),2500);return()=>clearInterval(id);},[available,legacy,refresh]);
  useEffect(()=>{
    const epoch=++archiveEpoch.current;setArchive([]);setNextCursor(null);setArchiveError('');setArchiveLoading(!!session);
    if(session)void platformApi<ArchivePage>('/api/v1/games').then(page=>{if(epoch===archiveEpoch.current){setArchive(page.items);setNextCursor(page.nextCursor);}}).catch(e=>{if(epoch===archiveEpoch.current)setArchiveError((e as Error).message);}).finally(()=>{if(epoch===archiveEpoch.current)setArchiveLoading(false);});
    return()=>{archiveEpoch.current++;};
  },[session?.user.id,session?.activeGameId,game?.status,archiveAttempt]);
  const loadOlder=async()=>{
    if(!nextCursor||archiveLoading)return;const epoch=archiveEpoch.current;setArchiveLoading(true);setArchiveError('');
    try{
      const page=await platformApi<ArchivePage>('/api/v1/games?cursor='+encodeURIComponent(nextCursor));
      if(epoch===archiveEpoch.current){setArchive(items=>{const ids=new Set(items.map(item=>item.id));return [...items,...page.items.filter(item=>!ids.has(item.id))];});setNextCursor(page.nextCursor);}
    }catch(e){if(epoch===archiveEpoch.current)setArchiveError((e as Error).message);}
    finally{if(epoch===archiveEpoch.current)setArchiveLoading(false);}
  };
  useEffect(()=>{
    const active=!!session?.activeGameId&&!game?.result;protect(active);
    if(gameId&&game?.result)releaseFinishedGame(gameId);
    return()=>protect(false);
  },[session?.activeGameId,gameId,game?.result,protect,releaseFinishedGame]);
  useEffect(()=>{if(!gameId||!game||game.result)return;const id=setInterval(()=>setTick(x=>x+1),100);return()=>clearInterval(id);},[gameId,!!game,game?.result]);
  useEffect(()=>{
    if(!gameId||!session)return;let alive=true,retries=0,timer:ReturnType<typeof setTimeout>;setGame(null);gameRef.current=null;setError('');setConnection('connecting');
    async function connect(){
      try{
        const ticket=await platformApi<{ticket:string;wsUrl:string}>('/api/v1/socket-ticket',{gameId});if(!alive)return;
        const url=new URL(platformPath(ticket.wsUrl),location.origin);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('ticket',ticket.ticket);
        const ws=new WebSocket(url);socket.current=ws;
        ws.onmessage=e=>{if(!alive)return;let m:Envelope;try{m=JSON.parse(e.data);}catch{return;}
          if(m.type==='error'){setError(m.payload.message??'Please reconnect.');setPending(false);pendingId.current=null;if(m.seq!==sequence.current)ws.send(JSON.stringify({v:1,type:'sync',id:crypto.randomUUID(),gameId,seq:sequence.current,payload:{}}));return;}
          if(!m.payload?.fen||m.seq<sequence.current)return;
          const before=gameRef.current;gameRef.current=m.payload;sequence.current=m.seq;received.current=performance.now();setSeq(m.seq);setGame(m.payload);setConnection('connected');retries=0;
          if(m.id===pendingId.current){setPending(false);pendingId.current=null;}
          if(before&&m.payload.moves.length===before.moves.length+1){try{const last=replay(DEFAULT_POSITION,m.payload.moves.map(x=>x.uci)).history({verbose:true}).at(-1);if(last)sound.current(soundFor(last));}catch{}}
          if(m.payload.result&&!before?.result){sound.current('success');void refresh();}
        };
        ws.onclose=()=>{if(!alive)return;setConnection('reconnecting');setPending(false);pendingId.current=null;timer=setTimeout(()=>void connect(),Math.min(8000,800*2**Math.min(retries++,4)));};
        ws.onerror=()=>ws.close();
      }catch(e){if(alive){setError((e as Error).message);setConnection('reconnecting');timer=setTimeout(()=>void connect(),3000);}}
    }
    sequence.current=0;void connect();return()=>{alive=false;clearTimeout(timer);socket.current?.close();socket.current=null;};
  },[gameId,session?.user.id,refresh]);
  const action=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();await refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  const send=(type:string,payload:object={})=>{const ws=socket.current;if(ws?.readyState!==WebSocket.OPEN||pending)return;const id=crypto.randomUUID();pendingId.current=id;setPending(true);ws.send(JSON.stringify({v:1,type,id,gameId,seq:sequence.current,payload}));};
  const play:PlayMove=(from,to,promotion)=>send('move',{uci:from+to+(promotion??'')});
  const side=game?(game.whiteId===session?.user.id?'w':'b'):null,last=game?.moves.at(-1)?.uci;
  const lastTurn=last?{from:last.slice(0,2) as Square,to:last.slice(2,4) as Square}:undefined;
  const elapsed=game&&!game.paused&&!game.result&&connection==='connected'?Math.max(0,performance.now()-received.current):0;
  const clock=(side:'w'|'b')=>formatClock(Math.max(0,(side==='w'?game?.whiteMs??0:game?.blackMs??0)-(game?.turn===side?elapsed:0)));
  const completed:RecordGame|null=game?.result?{
    id:gameId,kind:'online',side:game.whiteId===session?.user.id?'w':game.blackId===session?.user.id?'b':undefined,
    start:DEFAULT_POSITION,moves:game.moves.map(m=>m.uci),
    white:game.whiteId===session?.user.id?session.user.name:t('Opponent','প্রতিপক্ষ'),
    black:game.blackId===session?.user.id?session.user.name:t('Opponent','প্রতিপক্ষ'),date:Date.now(),
    ended:{winner:game.result.winner,reason:game.result.reason==='checkmate'?'mate':'record'}
  }:null;
  async function saveForPractice(item:RecordGame,fen:string) {
    const user=session?.user.id;
    const [verified]=await collectFinishes([item]);
    if(!user||user!==currentUser.current||!item.side||!verified||verified.examples[0].finish.played.after!==fen)
      throw Error(t('Could not verify this checkmate.','এই মাতটি যাচাই করা যায়নি।'));
    if(!saveGame(item))throw Error(t('Could not save to this browser.','এই ব্রাউজারে রাখা যায়নি।'));
    notice(t('Saved to My finishes on this device.','এই ডিভাইসে নিজের খেলার মাতে রাখা হয়েছে।'));
    navigate('training',FINISH_TRAINING);
  }
  async function openArchive(item:Archive,practice=false) {
    const {state}=await platformApi<{state:PlatformGame}>('/api/v1/games/'+item.id);
    if(!state?.fen)throw Error(t('This game has not started yet.','খেলা এখনও শুরু হয়নি।'));
    if(!state.result&&!practice){setGameId(item.id);return;}
    const moves=state.moves.map(m=>m.uci),date=new Date(item.createdAt).getTime();
    if(practice){
      if(state.result?.reason!=='checkmate'||state.result.winner!==item.result?.winner)
        throw Error(t('This game did not end in the expected checkmate.','প্রত্যাশিত মাতে এই খেলা শেষ হয়নি।'));
      await saveForPractice({id:item.id,kind:'online',start:DEFAULT_POSITION,moves,date,
        white:item.whiteName,black:item.blackName,ended:{winner:state.result.winner,reason:'mate'},
        side:state.whiteId===session?.user.id?'w':state.blackId===session?.user.id?'b':undefined},state.fen);
    }else if(state.result){
      saveText(exportPgn(replay(DEFAULT_POSITION,moves),{winner:state.result.winner,reason:'record'},item.whiteName,item.blackName,date),`rookaxis-${item.id}.pgn`,'application/x-chess-pgn');
    }
  }
  const saveLabel=t('Save for practice on this device','এই ডিভাইসে অনুশীলনের জন্য রাখুন');
  const endReasons:Record<string,string>={
    checkmate:t('Checkmate','কিস্তিমাত'),resignation:t('Resignation','হার মেনে নিয়েছেন'),agreement:t('By agreement','সম্মতিতে ড্র'),
    timeout:t('Time expired','সময় শেষ'),'timeout-insufficient-material':t('Time expired · insufficient material','সময় শেষ · মাত করার মতো ঘুঁটি নেই'),
    stalemate:t('Stalemate','স্টেলমেট'),'insufficient-material':t('Insufficient material','মাত করার মতো ঘুঁটি নেই'),
    'seventy-five-move':t('Seventy-five-move rule','পঁচাত্তর চালের নিয়ম'),'fivefold-repetition':t('Fivefold repetition','একই অবস্থান পাঁচবার'),
    'fifty-move-claim':t('Fifty-move rule','পঞ্চাশ চালের নিয়ম'),'threefold-claim':t('Threefold repetition','একই অবস্থান তিনবার'),
    abandonment:t('Player disconnected','খেলোয়াড় সংযোগ হারিয়েছেন'),'both-disconnected':t('Both players disconnected','দুই খেলোয়াড় সংযোগ হারিয়েছেন')
  };
  if(legacy)return <><div className="platform-legacy-bar"><span>{t('Guest casual rooms','Guest casual rooms')}</span><button className="desk-button" onClick={()=>{setLegacy(false);history.replaceState({},'',location.pathname+'?mode=online');}}>{t('Account platform','Account platform')}<ArrowRight size={15}/></button></div><Online/></>;
  return <div className="platform-page platform-online">
    <header className="platform-intro"><div><p className="desk-eyebrow">ROOKAXIS / PLAY BETA</p><h2>{t('A real game.','একটি সত্যিকারের খেলা।')}<em>{t('Your next chapter.','আপনার পরের অধ্যায়।')}</em></h2><p>{t('Find a human opponent, build a rating, and return to every move. Your Studio board is ready.','প্রতিপক্ষ খুঁজুন, rating গড়ুন, প্রতিটি চালে ফিরে আসুন। আপনার Studio board প্রস্তুত।')}</p></div><span className={'platform-live '+(available?'is-live':'')} role="status"><Radio size={14}/>{available===null?t('Connecting','সংযোগ হচ্ছে'):available?t('Platform online','Platform সচল'):t('Online play unavailable','অনলাইন খেলা এখন অনুপলব্ধ')}</span></header>
    {available===false?<section className="platform-offline" aria-labelledby="platform-unavailable-title"><ShieldCheck size={28}/><h3 id="platform-unavailable-title">{t('Keep playing while online play is unavailable.','অনলাইন খেলা বন্ধ থাকলেও খেলে যান।')}</h3><p>{preview?t('This GitHub Pages preview includes local games, analysis and training. Accounts and online matches require the Rookaxis server.','GitHub Pages প্রিভিউতে লোকাল খেলা, বিশ্লেষণ ও অনুশীলন চালু আছে। অ্যাকাউন্ট ও অনলাইন খেলার জন্য Rookaxis সার্ভার প্রয়োজন।'):t('We cannot connect to the account service. Sign-in, online matches and cloud game history are unavailable on this connection. You can still play on this device or solve puzzles.','Account service-এর সঙ্গে সংযোগ হচ্ছে না। এই সংযোগে sign-in, অনলাইন খেলা ও cloud game history পাওয়া যাচ্ছে না। এই ডিভাইসে খেলতে বা puzzle সমাধান করতে পারেন।')}</p><div className="platform-offline-actions"><button className="desk-button highlight" onClick={()=>navigate('computer')}>{t('Play on this device','এই ডিভাইসে খেলুন')}<ArrowRight size={17}/></button><button className="desk-button" onClick={()=>navigate('puzzles')}>{t('Solve puzzles','Puzzle সমাধান করুন')}</button>{preview?<button className="desk-button" onClick={()=>navigate('training',3)}>{t('Film studies','ভিডিওর পাঠ')}</button>:<button className="desk-button" onClick={()=>retryHealth(x=>x+1)}>{t('Retry connection','আবার সংযোগ করুন')}</button>}</div><p>{t('Games played on this device stay in this browser. They do not affect your online rating.','এই ডিভাইসের খেলা এই browser-এ সংরক্ষিত থাকে। এতে অনলাইন rating বদলায় না।')}</p></section>:available===null?<p role="status"><LoaderCircle className="spin"/>{t('Checking the playing hall…','খেলার ঘর প্রস্তুত হচ্ছে…')}</p>:<>
      {game?<Frame flip={flip} rotate={()=>setFlip(!flip)} finished={!!game.result} panel={<div className="platform-game-panel">
        <div className="platform-game-title"><span>{game.control} · {game.rated?t('Rated','Rated'):t('Casual','Casual')}</span><span className="platform-live"><Radio size={12}/>{connection}</span></div>
        {game.result&&completed?<GameResult id={gameId} white={completed.white} black={completed.black} plies={game.moves.length} result={{
          title:game.result.winner?game.result.winner===side?t('You won','আপনি জিতেছেন'):t('Your opponent won','প্রতিপক্ষ জিতেছেন'):t('Draw','ড্র'),
          description:endReasons[game.result.reason]??game.result.reason.replaceAll('-',' '),
          score:game.result.winner==='w'?'1–0':game.result.winner==='b'?'0–1':'½–½'
        }}>
          <button className="desk-button highlight" onClick={()=>{setGameId('');setGame(null);void refresh();}}>{t('Back to the hall','খেলার ঘরে ফিরুন')}<ArrowRight size={16}/></button>
          <div className="desk-pair"><button className="desk-button" onClick={()=>look(completed)}>{t('Review this game','খেলা বিশ্লেষণ')}</button><PgnButton game={completed}/></div>
          <GameFilmActions game={completed}/>
          {completed.ended?.reason==='mate'&&completed.side&&<button className="slim-link" disabled={busy}
            onClick={()=>void action(()=>saveForPractice(completed,game.fen))}>{saveLabel}</button>}
        </GameResult>:<h3>{game.turn===side?t('Your move','আপনার চাল'):t('Their move','প্রতিপক্ষের চাল')}</h3>}
        {game.paused&&<p role="status">{t('Storage recovery: clocks are paused.','Storage recovery চলছে: ঘড়ি থেমে আছে।')}</p>}
        <div className="platform-move-list" aria-label={t('Moves','চাল')}>{game.moves.map((m,i)=><span key={i}>{i%2===0&&<small>{Math.floor(i/2)+1}.</small>}{m.san}</span>)}</div>
        {!game.result&&<div className="platform-game-actions"><button className="desk-button" disabled={pending||connection!=='connected'} onClick={()=>setConfirm(true)}><Flag size={15}/>{t('Resign','হার মানুন')}</button><button className="desk-button" disabled={pending||connection!=='connected'} onClick={()=>send(game.drawOffer&&game.drawOffer!==session?.user.id?'draw-accept':'draw-offer')}><Handshake size={15}/>{game.drawOffer&&game.drawOffer!==session?.user.id?t('Accept draw','ড্র গ্রহণ'):t('Offer draw','ড্র প্রস্তাব')}</button><button className="desk-button" disabled={pending||connection!=='connected'||game.turn!==side} onClick={()=>send('draw-claim')}>{t('Claim draw','ড্র দাবি')}</button></div>}
        <PlatformSafety opponentId={side==='w'?game.blackId:game.whiteId} gameId={gameId} role={session?.profile.role}/><p className="platform-note">{t('Moves and clocks are committed by the game server. Reconnects restore the saved position.','চাল ও সময় game server সংরক্ষণ করে। Reconnect করলে সংরক্ষিত অবস্থান ফিরে আসে।')}</p>
      </div>}>
        <div className="platform-player"><span>{t('Opponent','প্রতিপক্ষ')} · {side==='w'?t('Black','কালো'):t('White','সাদা')}</span><strong lang="en">{clock(side==='w'?'b':'w')}</strong></div>
        <Board fen={game.fen} show3d={style.show3d} coordinates={style.coordinates} theme={style.theme} flip={(side==='b')!==flip} last={lastTurn} onPlay={play} disabled={pending||connection!=='connected'||game.paused||!!game.result||game.turn!==side}/>
        <div className="platform-player you"><span>{session?.user.name} · {side==='w'?t('White','সাদা'):t('Black','কালো')}</span><strong lang="en">{clock(side??'w')}</strong></div>
      </Frame>:<div className="platform-hall"><section className="platform-matchmaker"><div className="platform-panel-heading"><Users size={20}/><h3>{t('Take your seat','আপনার আসনে বসুন')}</h3></div>
        <fieldset className="desk-field"><legend>{t('Choose your pace','খেলার গতি')}</legend><div className="platform-controls">{['1+0','3+2','5+0','10+0','15+10'].map(c=><button key={c} onClick={()=>setControl(c)} aria-pressed={control===c} disabled={!!session?.matchmaking}><strong>{c.replace('+',' + ')}</strong><span>{c==='1+0'?'Bullet':c==='3+2'||c==='5+0'?'Blitz':'Rapid'}</span></button>)}</div></fieldset>
        <div className="platform-rated"><button role="switch" aria-checked={rated} onClick={()=>setRated(!rated)} disabled={!!session?.matchmaking}><i>{rated&&<Check size={13}/>}</i><span>{t('Rated game','Rated খেলা')}<small>{t('Verified account · Glicko-2','যাচাইকৃত account · Glicko-2')}</small></span></button></div>
        {session?.matchmaking?<div className="platform-search" role="status"><LoaderCircle className="spin" size={22}/><strong>{t('Finding your opponent…','প্রতিপক্ষ খোঁজা হচ্ছে…')}</strong><p>{t('The rating range grows while you wait. Every opponent is a person.','অপেক্ষার সঙ্গে rating range বাড়ে। প্রতিপক্ষ একজন মানুষ।')}</p><button className="desk-button" disabled={busy} onClick={()=>void action(async()=>{await platformApi('/api/v1/matchmaking',{},'DELETE');})}>{t('Cancel search','খোঁজা বাতিল')}</button></div>:<button className="desk-button highlight platform-play-button" disabled={busy||!session||rated&&(!session.user.emailVerified||session.user.isAnonymous)} onClick={()=>void action(async()=>{const match=await platformApi<{gameId?:string}>('/api/v1/matchmaking',{control,rated});if(match.gameId)setGameId(match.gameId);else{setGameId('');setGame(null);}})}>{busy?<LoaderCircle className="spin" size={18}/>:<ArrowRight size={18}/>} {t('Find a game','প্রতিপক্ষ খুঁজুন')}</button>}
        {rated&&(!session?.user.emailVerified||session?.user.isAnonymous)&&<p className="platform-note">{t('Create an account and verify your email to enter rated matchmaking.','Rated matchmaking-এর জন্য account তৈরি করে ইমেইল যাচাই করুন।')}</p>}
        <div className="platform-invite"><h4><Link2 size={16}/>{t('Play someone you know','পরিচিত কারও সঙ্গে খেলুন')}</h4><button className="desk-button" disabled={!session||busy||!!session.matchmaking} onClick={()=>void action(async()=>{const c=await platformApi<{id:string}>('/api/v1/challenges',{control,rated});const url=new URL(location.pathname,location.origin);url.searchParams.set('mode','online');url.searchParams.set('challenge',c.id);setInvite(url.href);})}>{t('Create an invitation','আমন্ত্রণ তৈরি')}</button>{invite&&<label>{t('Share this link','এই link পাঠান')}<input readOnly value={invite} onFocus={e=>e.target.select()}/><button className="desk-button" onClick={()=>void navigator.clipboard.writeText(invite)}>{t('Copy link','Link copy')}</button></label>}{shared&&<button className="desk-button highlight" disabled={!session||busy} onClick={()=>void action(async()=>{const match=await platformApi<{gameId:string}>('/api/v1/challenges/'+shared+'/accept',{});setGameId(match.gameId);setShared(null);history.replaceState({},'',location.pathname+'?mode=online');})}>{t('Accept shared invitation','আমন্ত্রণ গ্রহণ')}</button>}</div>
      </section><div><PlatformAccount session={session} refresh={refresh}/><PlatformSafety role={session?.profile.role}/></div></div>}
      {!game&&session&&<section className="platform-archive" aria-busy={archiveLoading}>
        <div className="platform-panel-heading"><h3>{t('Your game archive','আপনার খেলার সংগ্রহ')}</h3><span>{t('Stored with your account','আপনার account-এ সংরক্ষিত')}</span></div>
        {archive.length?<div className="platform-archive-rows">{archive.map(g=><div key={g.id} className="platform-archive-item">
          <button className="platform-archive-row" disabled={busy} onClick={()=>void action(()=>openArchive(g))}>
            <span>{g.whiteName}<small>vs {g.blackName}</small></span><span>{g.control}<small>{g.rated?'Rated':'Casual'}</small></span>
            <strong>{g.result?g.result.winner==='w'?'1–0':g.result.winner==='b'?'0–1':'½–½':t('Resume','ফিরুন')}</strong><ArrowRight size={16}/>
          </button>
          {g.result?.reason==='checkmate'&&<button className="slim-link" disabled={busy||!!session.matchmaking}
            aria-label={saveLabel+' · '+g.whiteName+' — '+g.blackName}
            onClick={()=>void action(()=>openArchive(g,true))}>{saveLabel}<ArrowRight size={15}/></button>}
        </div>)}</div>:!archiveLoading&&!archiveError&&<p>{t('Your first game begins a new story. Finished games will appear here.','প্রথম খেলা থেকেই নতুন গল্প। শেষ হওয়া খেলা এখানে থাকবে।')}</p>}
        {archiveLoading&&<p role="status">{t('Loading games…','খেলা লোড হচ্ছে…')}</p>}
        {archiveError&&<p className="platform-error" role="alert">{archiveError}</p>}
        <div className="platform-archive-actions">{nextCursor&&<button className="desk-button" disabled={archiveLoading} onClick={()=>void loadOlder()}>{archiveError?t('Retry older games','পুরোনো খেলা আবার লোড করুন'):t('Load older games','পুরোনো খেলা দেখুন')}<ArrowRight size={15}/></button>}{archiveError&&<button className="desk-button" disabled={archiveLoading} onClick={()=>retryArchive(x=>x+1)}>{t('Refresh game history','খেলার সংগ্রহ আবার লোড করুন')}</button>}</div>
      </section>}
    </>}
    {error&&<p className="platform-error" role="alert">{error}</p>}
    {confirm&&<Confirmation title={t('Resign this game?','এই খেলায় হার মানবেন?')} body={t('Your opponent will win. The result will be saved.','প্রতিপক্ষ জিতবেন। ফল সংরক্ষণ হবে।')} yes={t('Resign','হার মানুন')} close={()=>setConfirm(false)} accept={()=>{send('resign');setConfirm(false);}}/>}
  </div>;
}
