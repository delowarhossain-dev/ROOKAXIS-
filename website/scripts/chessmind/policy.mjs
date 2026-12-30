import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Chess,DEFAULT_POSITION } from "chess.js";
import { studyPosition,terminalPosition } from "./position.mjs";

export const policyRoot=fileURLToPath(new URL("../../.data/chessmind/models/",import.meta.url));
export const hash=value=>createHash("sha256").update(typeof value==="string"?value:JSON.stringify(value)).digest("hex");
const values={p:1,n:3,b:3.2,r:5,q:9,k:0},inputs=22,hidden=12;
export function random(seed=73){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const center=square=>1-(Math.abs(square.charCodeAt(0)-100.5)+Math.abs(Number(square[1])-4.5))/7;

/** Original small feature ranker. Candidate scores are normalized exclusively
 * over the rules engine's legal moves. No search strength or Elo is implied. */
function candidates(board){
  const turn=board.turn(),early=Number(board.fen().split(" ")[5])<9;
  return board.moves({verbose:true}).map(move=>{
    const forward=turn==="w"?1:-1;
    const features=[1,values[move.captured]||0,values[move.promotion]||0,move.san.includes("+")?1:0,move.san.includes("#")?1:0,
      center(move.to),center(move.to)-center(move.from),move.flags.includes("k")||move.flags.includes("q")?1:0,
      early&&["b","n"].includes(move.piece)&&move.from[1]===(turn==="w"?"1":"8")?1:0,
      early&&move.piece==="q"?1:0,move.piece==="p"?(Number(move.to[1])-Number(move.from[1]))*forward/2:0,
      move.piece==="p"&&["d","e"].includes(move.to[0])?1:0,
      ...["p","n","b","r","q","k"].map(piece=>piece===move.piece?1:0),
      (move.to.charCodeAt(0)-97)/7,((Number(move.to[1])-1)*(turn==="w"?1:-1)+(turn==="w"?0:7))/7,
      values[move.piece]/9,early?1:0];
    return {uci:move.lan,san:move.san,features};
  });
}
function forward(model,rows){
  const layers=rows.map(row=>model.w1.map((weights,j)=>Math.tanh(weights.reduce((sum,w,i)=>sum+w*row.features[i],model.b1[j]))));
  const logits=layers.map(layer=>layer.reduce((sum,a,j)=>sum+a*model.w2[j],model.b2));
  const maximum=Math.max(...logits),exps=logits.map(value=>Math.exp(value-maximum)),sum=exps.reduce((a,b)=>a+b,0);
  return {layers,probabilities:exps.map(value=>value/sum)};
}
export function validateModel(model){
  const vector=(value,n)=>Array.isArray(value)&&value.length===n&&value.every(x=>Number.isFinite(x)&&Math.abs(x)<100);
  return !!model&&model.format===1&&model.inputs===inputs&&model.hidden===hidden&&Array.isArray(model.w1)&&model.w1.length===hidden&&model.w1.every(row=>vector(row,inputs))&&vector(model.b1,hidden)&&vector(model.w2,hidden)&&Number.isFinite(model.b2)&&Math.abs(model.b2)<100;
}
export function predictPolicy(model,fen){
  if(!validateModel(model))throw Error("Invalid learned policy.");
  const board=studyPosition(fen);
  if(terminalPosition(board))return [];
  const rows=candidates(board),{probabilities}=forward(model,rows);
  return rows.map((row,i)=>({uci:row.uci,san:row.san,probability:probabilities[i]})).sort((a,b)=>b.probability-a.probability||a.uci.localeCompare(b.uci));
}
export function prepareGames(games){
  if(!Array.isArray(games)||games.length>1500)throw Error("Invalid training corpus.");
  const seenGames=new Set(),seenPositions=new Set(),groups={train:[],validation:[]},sourceIds=new Set();
  for(const game of games){
    if(typeof game.id!=="string"||typeof game.sourceId!=="string"||!(/^(seed:|contrib:)/.test(game.sourceId))||!Array.isArray(game.moves)||game.moves.length>500)throw Error("Every game needs a provenance source and bounded legal main line.");
    const start=studyPosition(game.start||DEFAULT_POSITION).fen(),fingerprint=hash([start,game.moves]);
    if(seenGames.has(fingerprint))continue;seenGames.add(fingerprint);sourceIds.add(game.sourceId);
    const group=parseInt(fingerprint.slice(0,6),16)%5===0?"validation":"train",board=new Chess(start);
    for(const uci of game.moves){
      if(terminalPosition(board))throw Error("Training game continues after a terminal position.");
      const fen=board.fen(),key=fen.split(" ").slice(0,4).join(" ");
      const rows=candidates(board),target=rows.findIndex(row=>row.uci===uci);
      if(target<0)throw Error("Training corpus contains an illegal move.");
      if(!seenPositions.has(key)){seenPositions.add(key);groups[group].push({fen,key,gameId:fingerprint,rows,target});}
      board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
    }
  }
  return {...groups,sourceIds:[...sourceIds].sort(),datasetHash:hash([...seenGames].sort())};
}
function metrics(model,examples){
  let top1=0,top3=0,loss=0;
  for(const example of examples){
    const p=forward(model,example.rows).probabilities,sorted=p.map((p,i)=>({p,i})).sort((a,b)=>b.p-a.p);
    top1+=sorted[0].i===example.target?1:0;top3+=sorted.slice(0,3).some(row=>row.i===example.target)?1:0;
    loss-=Math.log(Math.max(1e-12,p[example.target]));
  }
  const n=examples.length;
  return {top1:n?top1/n:0,top3:n?top3/n:0,crossEntropy:n?loss/n:0,illegalRate:0};
}
export function trainPolicy(games,{epochs=32,learningRate=.018,seed=73}={}){
  if(!Number.isInteger(epochs)||epochs<1||epochs>100||!(learningRate>0&&learningRate<=.1))throw Error("Invalid training configuration.");
  const data=prepareGames(games);
  if(data.train.length<20||data.validation.length<5)throw Error("Training requires independent game groups for at least 20 train and 5 validation positions.");
  const rng=random(seed),model={format:1,inputs,hidden,w1:Array.from({length:hidden},()=>Array.from({length:inputs},()=>(rng()-.5)*.3)),b1:Array(hidden).fill(0),w2:Array.from({length:hidden},()=>(rng()-.5)*.3),b2:0};
  const baseline=metrics(model,data.validation),losses=[];
  for(let epoch=0;epoch<epochs;epoch++){
    const examples=[...data.train];
    for(let i=examples.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[examples[i],examples[j]]=[examples[j],examples[i]];}
    let loss=0;
    for(const example of examples){
      const {layers,probabilities}=forward(model,example.rows),dw1=model.w1.map(()=>Array(inputs).fill(0)),db1=Array(hidden).fill(0),dw2=Array(hidden).fill(0);
      loss-=Math.log(Math.max(1e-12,probabilities[example.target]));
      for(let i=0;i<example.rows.length;i++){
        const delta=probabilities[i]-(i===example.target?1:0);
        for(let j=0;j<hidden;j++){
          dw2[j]+=delta*layers[i][j];const gradient=delta*model.w2[j]*(1-layers[i][j]*layers[i][j]);db1[j]+=gradient;
          for(let k=0;k<inputs;k++)dw1[j][k]+=gradient*example.rows[i].features[k];
        }
      }
      const rate=learningRate/(1+epoch*.03);
      for(let j=0;j<hidden;j++){
        model.w2[j]-=rate*(dw2[j]+.0001*model.w2[j]);model.b1[j]-=rate*db1[j];
        for(let k=0;k<inputs;k++)model.w1[j][k]-=rate*(dw1[j][k]+.0001*model.w1[j][k]);
      }
    }
    losses.push(loss/examples.length);
  }
  return {model,report:{trainingPositions:data.train.length,validationPositions:data.validation.length,metrics:metrics(model,data.validation),baseline,trainingLoss:losses,sourceIds:data.sourceIds,datasetHash:data.datasetHash,config:{epochs,learningRate,seed},split:"game-content hash; globally deduplicated FEN (first four fields); synthetic-only benchmark unless opted-in games supplied"}};
}
export function evaluatePolicy(model,games){const data=prepareGames(games);return {metrics:metrics(model,data.validation),validationPositions:data.validation.length,datasetHash:data.datasetHash};}

export function savePolicy(model,report,{dataRoot=policyRoot}={}){
  if(!validateModel(model))throw Error("Refusing invalid model weights.");
  fs.mkdirSync(dataRoot,{recursive:true,mode:0o700});
  const serialized=JSON.stringify(model),checksum=hash(serialized),version="tiny-"+report.datasetHash.slice(0,8)+"-"+checksum.slice(0,8);
  const card={name:"ChessMind Tiny Policy",version,architecture:"22 → 12 tanh → 1 legal-move ranker (289 trainable parameters)",trainedAt:new Date().toISOString(),stage:"experimental",...report};
  const artifact={model,card},filename=version+".json",content=JSON.stringify(artifact);
  const temporary=path.join(dataRoot,filename+".tmp");fs.writeFileSync(temporary,content,{mode:0o600});fs.renameSync(temporary,path.join(dataRoot,filename));
  const manifest={format:1,file:filename,checksum:hash(content)};
  const tempManifest=path.join(dataRoot,"active.json.tmp");fs.writeFileSync(tempManifest,JSON.stringify(manifest),{mode:0o600});fs.renameSync(tempManifest,path.join(dataRoot,"active.json"));
  return card;
}
export function loadActivePolicy({dataRoot=policyRoot,isSourceAllowed=source=>source.startsWith("seed:")}={}){
  try{
    const manifest=JSON.parse(fs.readFileSync(path.join(dataRoot,"active.json"),"utf8"));
    if(manifest.format!==1||!/^tiny-[a-f0-9]{8}-[a-f0-9]{8}\.json$/.test(manifest.file))return null;
    const content=fs.readFileSync(path.join(dataRoot,manifest.file),"utf8");
    if(Buffer.byteLength(content)>100000||hash(content)!==manifest.checksum)return null;
    const artifact=JSON.parse(content);
    if(!validateModel(artifact.model)||!Array.isArray(artifact.card?.sourceIds)||!artifact.card.sourceIds.every(isSourceAllowed)||artifact.card.stage!=="experimental")return null;
    return artifact;
  }catch{return null;}
}
