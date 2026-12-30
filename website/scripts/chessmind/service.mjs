import { randomUUID } from "node:crypto";
import { analyzePosition,engineInfo } from "./engine.mjs";
import { studyPosition,terminalPosition } from "./position.mjs";
import { cookieToken,sessionCookie } from "./store.mjs";
import { buildCoaching,knowledgeInfo } from "./knowledge.mjs";
import { loadActivePolicy,predictPolicy } from "./policy.mjs";

class ApiError extends Error {
  constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
const fail=(status,code,message)=>{throw new ApiError(status,code,message);};
const publicCard=card=>card?Object.fromEntries(["name","version","architecture","trainedAt","trainingPositions","validationPositions","metrics","baseline","config","split","stage","datasetHash"].map(key=>[key,card[key]])):null;

/** Same-origin guest study API. Identity and consent are separate. Jobs and
 * results are private to a random HttpOnly capability and expire in memory. */
export function createChessMind({store,base="",origins=[],isPlaying=()=>false,engine=analyzePosition,now=Date.now,policyRoot}={}) {
  const prefix=base+"/api/chessmind",jobs=new Map(),queue=[],limits=new Map();
  let running=false,closed=false;
  const policy=()=>loadActivePolicy({...(policyRoot?{dataRoot:policyRoot}:{}),isSourceAllowed:id=>store.isSourceAllowed(id)});
  function identity(request,create=false){
    const found=store.resolve(cookieToken(request));
    if(found)return {id:found.id,consent:!!found.consent};
    if(!create)return null;
    const value=store.create();
    return {id:value.id,consent:false,cookie:sessionCookie(value.token,{base,secure:!!request.socket.encrypted||process.env.CHESSMIND_SECURE_COOKIE==="1"})};
  }
  function rate(key,max,window=60000){
    const old=limits.get(key),record=old&&now()-old.at<window?old:{at:now(),n:0};
    limits.set(key,record);
    if(++record.n>max)fail(429,"rate-limit","Too many requests. Give the study room a moment.");
    if(limits.size>10000)for(const [id,value] of limits)if(now()-value.at>=window)limits.delete(id);
  }
  function fair(id){if(isPlaying(id))fail(403,"live-game","Finish your live online game before requesting study assistance.");}
  function releaseExpired(){
    for(const [id,job] of jobs)if(now()-job.createdAt>15*60000){job.controller.abort();jobs.delete(id);}
  }
  async function pump(){
    if(running||closed)return;running=true;
    try{while(queue.length&&!closed){
      const job=queue.shift();
      if(!jobs.has(job.id)||job.status!=="queued")continue;
      try{
        fair(job.owner);
        if(!store.me(job.owner))fail(401,"session-expired","Your study session expired. Reopen the study room.");
        job.status="running";const started=performance.now();
        const board=studyPosition(job.fen),terminal=terminalPosition(board);
        const analysis=terminal?{name:"Stockfish 19",depth:0,lines:[]}:await engine(job.fen,{signal:job.controller.signal});
        if(job.controller.signal.aborted)throw Error("Analysis cancelled.");
        fair(job.owner);
        const active=policy();
        const candidates=active&&!terminal?predictPolicy(active.model,job.fen).slice(0,5):[];
        job.result={fen:board.fen(),turn:board.turn(),terminal,engine:analysis,
          policy:active?{name:active.card.name,version:active.card.version,candidates}:null,
          coaching:buildCoaching({fen:job.fen,locale:job.locale,intent:job.intent,lines:analysis.lines,terminal}),
          trace:{requestId:job.id,elapsedMs:Math.round(performance.now()-started),legalMoves:board.moves().length,knowledgeVersion:knowledgeInfo.version}};
        job.status="completed";
      }catch(error){job.status="failed";job.error=error instanceof ApiError?error.message:"Analysis could not finish. Please try again.";job.code=error.code||"analysis-failed";}
    }}finally{running=false;}
  }
  function originAllowed(request){
    const origin=request.headers.origin;
    const own=["http://"+request.headers.host,"https://"+request.headers.host];
    // Browser mutations require an explicit Origin. There is no wildcard CORS.
    return typeof origin==="string"&&[...own,...origins].includes(origin);
  }
  function reply(response,status,value,headers={}){
    response.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers});
    response.end(JSON.stringify(value));
  }
  async function readBody(request){
    if(!(request.headers["content-type"]||"").toLowerCase().startsWith("application/json"))fail(415,"content-type","Send JSON to the study service.");
    if(Number(request.headers["content-length"])>40000)fail(413,"body-limit","This request is too large.");
    let size=0;const chunks=[];
    for await(const chunk of request){size+=chunk.length;if(size>40000)fail(413,"body-limit","This request is too large.");chunks.push(chunk);}
    try{const value=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!value||typeof value!=="object"||Array.isArray(value))throw Error();return value;}
    catch{fail(400,"invalid-json","Enter a valid JSON request.");}
  }
  async function dispatch(request,response,route){
    try{
      if(closed)fail(503,"unavailable","The study service is stopping.");
      releaseExpired();
      const ip=request.socket.remoteAddress||"unknown",method=request.method;
      if(method!=="GET"){
        if(!originAllowed(request))fail(403,"origin","Open the study service from its configured website.");
      }else if(request.headers.origin&&!originAllowed(request))fail(403,"origin","This origin cannot access study sessions.");
      rate("requests:"+ip,240);
      if(method==="GET"&&route==="/status"){
        const active=policy();
        return reply(response,200,{version:"1",engine:engineInfo(),policy:publicCard(active?.card),knowledge:knowledgeInfo});
      }
      if(method==="POST"&&route==="/session"){
        await readBody(request);rate("sessions:"+ip,30);
        const session=identity(request,true);
        return reply(response,200,store.me(session.id),session.cookie?{"Set-Cookie":session.cookie}:{});
      }
      const session=identity(request);
      if(!session)fail(401,"session-required","Open a private study session first.");
      const id=session.id;
      if(method==="GET"&&route==="/me")return reply(response,200,store.me(id));
      if(route==="/consent"&&method==="POST"){
        const body=await readBody(request);
        if(typeof body.enabled!=="boolean")fail(400,"invalid-consent","Choose whether to allow training contributions.");
        return reply(response,200,store.setConsent(id,body.enabled));
      }
      if(route==="/contributions"&&method==="GET")return reply(response,200,{items:store.contributions(id)});
      if(route==="/contributions"&&method==="POST"){
        rate("contribute:"+id,10);const body=await readBody(request);
        let receipt;try{receipt=store.contribute(id,body);}catch(error){fail(400,"invalid-contribution",error.message);}
        return reply(response,201,receipt);
      }
      if(route.startsWith("/contributions/")&&method==="DELETE"){
        const sourceId=decodeURIComponent(route.slice("/contributions/".length));
        if(!store.revoke(id,sourceId))fail(404,"missing-contribution","This contribution was not found in your session.");
        return reply(response,200,{deleted:true});
      }
      if(route==="/analyze"&&method==="POST"){
        fair(id);rate("analysis:"+id,8);rate("engine:"+ip,24);
        const body=await readBody(request);
        let board;try{board=studyPosition(body.fen);}catch(error){fail(400,"invalid-position",error.message);}
        if(!["en","bn"].includes(body.locale)||!["explain","plan"].includes(body.intent))fail(400,"invalid-task","Choose a supported study task and language.");
        if(queue.length>=8||jobs.size>=500)fail(503,"queue-full","The study room is busy. Try again in a moment.");
        if([...jobs.values()].some(job=>job.owner===id&&["queued","running"].includes(job.status)))fail(409,"job-pending","Your current position is still being analyzed.");
        const job={id:randomUUID(),owner:id,fen:board.fen(),locale:body.locale,intent:body.intent,status:"queued",createdAt:now(),controller:new AbortController()};
        jobs.set(job.id,job);queue.push(job);
        reply(response,202,{id:job.id,status:job.status});void pump();return;
      }
      if(route.startsWith("/jobs/")&&["GET","DELETE"].includes(method)){
        fair(id);const job=jobs.get(route.slice("/jobs/".length));
        if(!job||job.owner!==id)fail(404,"missing-job","This study job was not found in your session.");
        if(method==="DELETE"){job.controller.abort();jobs.delete(job.id);return reply(response,200,{cancelled:true});}
        // Re-check provenance on retrieval as well as generation. Withdrawn
        // contribution data can never keep serving an old learned policy.
        const result=job.result?{...job.result,policy:policy()?.card.version===job.result.policy?.version?job.result.policy:null}:undefined;
        return reply(response,200,{id:job.id,status:job.status,...(result?{result}:{}),...(job.error?{error:job.error,code:job.code}:{})});
      }
      fail(404,"not-found","Study endpoint not found.");
    }catch(error){if(!response.headersSent)reply(response,error.status||500,{error:error instanceof ApiError?error.message:"The study service is unavailable. Please try again.",code:error.code||"service-error"});else response.end();}
  }
  return {
    identity,
    handle(request,response){
      let pathname;try{pathname=new URL(request.url,"http://study.local").pathname;}catch{return false;}
      if(pathname!==prefix&&!pathname.startsWith(prefix+"/"))return false;
      if(request.method==="OPTIONS"&&originAllowed(request)){
        // Only development's explicit frontend origin receives credentialed CORS.
        const origin=request.headers.origin;
        reply(response,204,null,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Credentials":"true","Access-Control-Allow-Methods":"GET, POST, DELETE, OPTIONS","Access-Control-Allow-Headers":"Content-Type",Vary:"Origin"});return true;
      }
      if(origins.includes(request.headers.origin)){
        response.setHeader("Access-Control-Allow-Origin",request.headers.origin);response.setHeader("Access-Control-Allow-Credentials","true");response.setHeader("Vary","Origin");
      }
      void dispatch(request,response,pathname.slice(prefix.length));return true;
    },
    close(){if(closed)return;closed=true;for(const job of jobs.values())job.controller.abort();jobs.clear();queue.length=0;}
  };
}
