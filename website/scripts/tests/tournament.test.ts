import test from "node:test";
import assert from "node:assert/strict";
import { advanceRound, createTournament, recordResult, roundRobinPairings, standings, validateTournament, type Tournament } from "../../lib/tournament";

const names=(n:number)=>Array.from({length:n},(_,i)=>"Player "+i);
function finish(event:Tournament){return event.rounds.at(-1)!.reduce((e,p,i)=>p.black?recordResult(e,i,i%3===0?"1-0":i%3===1?"0-1":"1/2-1/2"):e,event);}

test("round robin schedules every pair once and every odd-field bye once, for 3–16 players",()=>{
  for(let n=3;n<=16;n++){
    let event=createTournament("Club",names(n),"roundrobin",3,1);
    const pairs=new Set<string>(),byes=new Set<string>();
    for(let r=0;r<event.limit;r++){
      const used=new Set<string>();
      for(const p of event.rounds[r]){
        assert.ok(!used.has(p.white));used.add(p.white);
        if(p.black){assert.ok(!used.has(p.black));used.add(p.black);const key=[p.white,p.black].sort().join(":");assert.ok(!pairs.has(key));pairs.add(key);}
        else{assert.ok(!byes.has(p.white));byes.add(p.white);assert.equal(p.result,"1-0");}
      }
      assert.equal(used.size,n);event=finish(event);if(r<event.limit-1)event=advanceRound(event);
    }
    assert.equal(pairs.size,n*(n-1)/2);assert.equal(byes.size,n%2?n:0);assert.throws(()=>advanceRound(event));assert.deepEqual(validateTournament(event),event);
  }
});

test("Swiss pairing avoids rematches in normal fields and rotates odd-player byes",()=>{
  for(const count of [5,7,8,12,16]){
    let event=createTournament("Swiss",names(count),"swiss",count%2?count:Math.min(5,count-1),1);
    const pairs=new Set<string>(),byes=new Set<string>();
    for(let r=0;r<event.limit;r++){
      const used=new Set<string>();
      for(const p of event.rounds[r]){
        used.add(p.white);
        if(p.black){used.add(p.black);const key=[p.white,p.black].sort().join(":");assert.ok(!pairs.has(key),`rematch n=${count} r=${r}`);pairs.add(key);}
        else{assert.ok(!byes.has(p.white));byes.add(p.white);}
      }
      assert.equal(used.size,count);event=finish(event);if(r<event.limit-1)event=advanceRound(event);
    }
  }
});

test("standings calculate exact score, wins, Buchholz and Sonneborn–Berger",()=>{
  const base=createTournament("Three",["Ada","Bela","Cato"],"roundrobin",1,1);
  const event:Tournament={...base,rounds:[[{white:"p0",black:"p1",result:"1-0"},{white:"p2",black:null,result:"1-0"}],[{white:"p0",black:"p2",result:"1/2-1/2"},{white:"p1",black:null,result:"1-0"}],[{white:"p1",black:"p2",result:"0-1"},{white:"p0",black:null,result:"1-0"}]]};
  const rows=standings(event),ada=rows.find(p=>p.id==="p0")!,bela=rows.find(p=>p.id==="p1")!,cato=rows.find(p=>p.id==="p2")!;
  assert.equal(ada.score,2.5);assert.equal(bela.score,1);assert.equal(cato.score,2.5);
  assert.equal(ada.buchholz,3.5);assert.equal(ada.sb,2.25);assert.equal(cato.sb,2.25);
  assert.equal(ada.played,2);assert.equal(ada.byes,1);assert.equal(ada.wins,1);assert.equal(ada.draws,1);
});

test("rounds cannot advance while pending and result editing only changes the current round",()=>{
  let event=createTournament("Club",names(4),"swiss",3,1);
  assert.throws(()=>advanceRound(event));assert.throws(()=>recordResult(event,99,"1-0"));
  const first=finish(event).rounds[0];event=advanceRound(finish(event));event=recordResult(event,0,"1/2-1/2");
  assert.deepEqual(event.rounds[0],first);assert.equal(event.rounds[1][0].result,"1/2-1/2");
});

test("event validation rejects duplicate, missing, malformed and premature results",()=>{
  const event=createTournament("Club",names(4),"swiss",3,1);
  assert.deepEqual(validateTournament(JSON.parse(JSON.stringify(event))),event);
  assert.throws(()=>createTournament("Club",["Ada","ada","Bela"],"swiss",2,1));
  assert.throws(()=>createTournament("Club",names(3),"swiss",4,1));
  assert.throws(()=>validateTournament({...event,rounds:[[{white:"p0",black:"p0",result:null},{white:"p2",black:"p3",result:null}]]}));
  assert.throws(()=>validateTournament({...event,rounds:[event.rounds[0],event.rounds[0]]}));
  assert.throws(()=>roundRobinPairings(event.players,99));
});
