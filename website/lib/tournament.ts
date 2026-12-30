export type Score="1-0"|"0-1"|"1/2-1/2";
export type Pairing={white:string;black:string|null;result:Score|null};
export type EventPlayer={id:string;name:string};
export type Tournament={v:1;id:string;name:string;format:"swiss"|"roundrobin";players:EventPlayer[];rounds:Pairing[][];limit:number;created:number};
export type Standing=EventPlayer&{score:number;wins:number;draws:number;played:number;buchholz:number;sb:number;balance:number;byes:number;opponents:string[];colors:string[];seed:number};
const scores=["1-0","0-1","1/2-1/2"];
export function standings(event:Tournament):Standing[]{
  const rows=new Map(event.players.map((p,i)=>[p.id,{...p,score:0,wins:0,draws:0,played:0,buchholz:0,sb:0,balance:0,byes:0,opponents:[],colors:[],seed:i} as Standing]));
  for(const round of event.rounds)for(const match of round){
    const w=rows.get(match.white)!;
    if(!match.black){if(match.result){w.score++;w.byes++;}continue;}
    const b=rows.get(match.black)!;
    // Pairing history includes the current round even when its result is pending.
    w.opponents.push(b.id);b.opponents.push(w.id);w.balance++;b.balance--;w.colors.push("w");b.colors.push("b");
    if(!match.result)continue;
    w.played++;b.played++;
    if(match.result==="1/2-1/2"){w.score+=.5;b.score+=.5;w.draws++;b.draws++;}
    else {const winner=match.result==="1-0"?w:b;winner.score++;winner.wins++;}
  }
  for(const round of event.rounds)for(const match of round){
    if(!match.black||!match.result)continue;
    const w=rows.get(match.white)!,b=rows.get(match.black)!;
    w.buchholz+=b.score;b.buchholz+=w.score;
    w.sb+=b.score*(match.result==="1-0"?1:match.result==="1/2-1/2"?.5:0);
    b.sb+=w.score*(match.result==="0-1"?1:match.result==="1/2-1/2"?.5:0);
  }
  return [...rows.values()].sort((a,b)=>b.score-a.score||(event.format==="swiss"?b.buchholz-a.buchholz:b.sb-a.sb)||b.wins-a.wins||a.seed-b.seed);
}
function colorCost(w:Standing,b:Standing){
  const streak=(p:Standing,c:string)=>p.colors.slice(-2).length===2&&p.colors.slice(-2).every(v=>v===c)?15:0;
  return Math.abs(w.balance+1)+Math.abs(b.balance-1)+streak(w,"w")+streak(b,"b");
}
export function swissPairings(event:Tournament):Pairing[]{
  let ordered=standings(event),bye:Standing|undefined;
  if(ordered.length%2){
    bye=[...ordered].sort((a,b)=>a.byes-b.byes||a.score-b.score||b.seed-a.seed)[0];
    ordered=ordered.filter(p=>p.id!==bye!.id);
  }
  let best:Pairing[]|null=null,bestCost=Infinity,visited=0;
  function search(pool:Standing[],pairs:Pairing[],cost:number){
    if(cost>=bestCost||visited++>75000)return;
    if(!pool.length){best=pairs;bestCost=cost;return;}
    const a=pool[0];
    const candidates=pool.slice(1).map(b=>{
      const flip=colorCost(b,a)<colorCost(a,b)||(colorCost(b,a)===colorCost(a,b)&&(a.seed+event.rounds.length)%2===1);
      return {b,flip,cost:(a.opponents.includes(b.id)?100000:0)+Math.abs(a.score-b.score)*100+Math.min(colorCost(a,b),colorCost(b,a))};
    }).sort((a,b)=>a.cost-b.cost||a.b.seed-b.b.seed);
    for(const {b,flip,cost:extra} of candidates)search(pool.filter(p=>p!==a&&p!==b),[...pairs,{white:flip?b.id:a.id,black:flip?a.id:b.id,result:null}],cost+extra);
  }
  search(ordered,[],0);
  if(!best)throw Error("Could not pair this round");
  const pairings=best as Pairing[];
  if(bye)pairings.push({white:bye.id,black:null,result:"1-0"});
  return pairings;
}
export function roundRobinPairings(players:EventPlayer[],round:number):Pairing[]{
  const ring:(string|null)[]=players.map(p=>p.id);
  if(ring.length%2)ring.push(null);
  if(!Number.isInteger(round)||round<0||round>=ring.length-1)throw Error("Invalid round");
  for(let r=0;r<round;r++)ring.splice(1,0,ring.pop()!);
  const result:Pairing[]=[];
  for(let i=0;i<ring.length/2;i++){
    let w=ring[i],b=ring[ring.length-1-i];
    if((i===0?round:i)%2)[w,b]=[b,w];
    if(!w)[w,b]=[b,w];
    result.push({white:w!,black:b,result:b?null:"1-0"});
  }
  return result;
}
export function advanceRound(event:Tournament):Tournament{
  if(event.rounds.length>=event.limit)throw Error("Tournament complete");
  if(event.rounds.at(-1)?.some(p=>!p.result))throw Error("Complete every result before pairing");
  const next=event.format==="swiss"?swissPairings(event):roundRobinPairings(event.players,event.rounds.length);
  return {...event,rounds:[...event.rounds,next]};
}
export function createTournament(name:string,names:string[],format:Tournament["format"],rounds:number,date=Date.now()):Tournament{
  const clean=names.map(n=>n.trim().replace(/\s+/g," "));
  if(clean.length<3||clean.length>16||clean.some(n=>!n||n.length>40)||new Set(clean.map(n=>n.toLocaleLowerCase())).size!==clean.length)throw Error("Enter 3–16 different player names, up to 40 characters each");
  if(!name.trim()||name.trim().length>80||!["swiss","roundrobin"].includes(format))throw Error("Enter an event name, up to 80 characters");
  const limit=format==="roundrobin"?clean.length+(clean.length%2)-1:rounds;
  if(!Number.isInteger(limit)||limit<1||limit>clean.length+(clean.length%2)-1)throw Error("Invalid round count");
  return advanceRound({v:1,id:"event-"+date,name:name.trim(),format,players:clean.map((name,i)=>({id:"p"+i,name})),rounds:[],limit,created:date});
}
export function recordResult(event:Tournament,board:number,score:Score|null):Tournament{
  const index=event.rounds.length-1,round=event.rounds[index];
  if(!round?.[board]?.black||(score!==null&&!scores.includes(score)))throw Error("Invalid result");
  return {...event,rounds:event.rounds.map((r,i)=>i===index?r.map((p,j)=>j===board?{...p,result:score}:p):r)};
}
export function validateTournament(value:unknown):Tournament{
  const e=value as Tournament;
  if(!e||e.v!==1||typeof e.id!=="string"||e.id.length>80||!Number.isFinite(e.created)||!Array.isArray(e.players)||e.players.some((p,i)=>!p||p.id!=="p"+i||typeof p.name!=="string")||!Array.isArray(e.rounds)||e.rounds.length<1||e.rounds.length>e.limit)throw Error("Invalid event file");
  // Validate structure and results without trusting an imported pairing algorithm.
  const blank=createTournament(e.name,e.players.map(p=>p.name),e.format,e.limit,e.created);
  if(e.limit!==blank.limit)throw Error("Invalid rounds");
  const ids=new Set(e.players.map(p=>p.id));
  for(let r=0;r<e.rounds.length;r++){
    const round=e.rounds[r];
    if(!Array.isArray(round)||round.length!==Math.ceil(e.players.length/2))throw Error("Invalid pairings");
    const used=new Set<string>();
    for(const p of round){
      if(!p||typeof p.white!=="string"||(p.black!==null&&typeof p.black!=="string")||p.black===""||!ids.has(p.white)||used.has(p.white)||p.white===p.black||(p.black===null&&p.result!=="1-0")||(p.result!==null&&!scores.includes(p.result)))throw Error("Invalid pairing");
      used.add(p.white);
      if(p.black){if(!ids.has(p.black)||used.has(p.black))throw Error("Duplicate player");used.add(p.black);}
      if(r<e.rounds.length-1&&!p.result)throw Error("Incomplete previous round");
    }
    if(used.size!==ids.size)throw Error("Missing player");
  }
  return {v:1,id:e.id,name:blank.name,format:blank.format,players:blank.players,rounds:e.rounds.map(r=>r.map(p=>({white:p.white,black:p.black,result:p.result}))),limit:blank.limit,created:e.created};
}
