import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trainPolicy,savePolicy,loadActivePolicy,evaluatePolicy } from "./policy.mjs";
import { seedGames } from "./seed.mjs";
import { openAiStore } from "./store.mjs";
import { roomDatabasePath } from "../room-store.mjs";

const root=fileURLToPath(new URL("../../.data/chessmind/",import.meta.url));
const args=process.argv.slice(2),exportOnly=args.includes("--export"),evaluate=args.includes("--evaluate");
const store=openAiStore({filename:roomDatabasePath(process.env.CHESSMIND_DATABASE||"chessmind/service.sqlite")});
try{
  if(exportOnly){
    const games=store.exportTraining();fs.mkdirSync(root,{recursive:true,mode:0o700});
    fs.writeFileSync(path.join(root,"approved-games.json"),JSON.stringify({format:1,exportedAt:new Date().toISOString(),games}),{mode:0o600});
    console.log(JSON.stringify({exportedGames:games.length,file:".data/chessmind/approved-games.json",notice:"Private opt-in normalized games. Delete stale exports after revocation; runtime refuses models with withdrawn sources."},null,2));
  }else{
    let games=seedGames();
    const i=args.indexOf("--input");
    if(i>=0){
      const file=path.resolve(args[i+1]||""),relative=path.relative(root,file);
      if(relative.startsWith("..")||path.isAbsolute(relative)||!relative||!fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep))throw Error("Training input must stay in website/.data/chessmind/.");
      const corpus=JSON.parse(fs.readFileSync(file,"utf8"));
      if(corpus.format!==1||!Array.isArray(corpus.games)||!corpus.games.every(game=>store.isSourceAllowed(game.sourceId)))throw Error("Export contains unapproved or revoked sources. Export again.");
      games=[...games,...corpus.games];
    }
    if(evaluate){
      const active=loadActivePolicy({isSourceAllowed:id=>store.isSourceAllowed(id)});
      if(!active)throw Error("No approved active model. Train one first.");
      const result=evaluatePolicy(active.model,games);
      console.log(JSON.stringify({version:active.card.version,...result,disclosure:"Held-out synthetic game groups; no human Elo claim."},null,2));
    }else{
      const {model,report}=trainPolicy(games);
      if(report.metrics.illegalRate!==0||!Number.isFinite(report.metrics.crossEntropy)||report.metrics.crossEntropy>report.baseline.crossEntropy)throw Error("Candidate failed evaluation; active model preserved.");
      const card=savePolicy(model,report);
      console.log(JSON.stringify({model:card.name,version:card.version,trainingPositions:card.trainingPositions,validationPositions:card.validationPositions,metrics:card.metrics,baseline:card.baseline,initialTrainingLoss:report.trainingLoss[0],finalTrainingLoss:report.trainingLoss.at(-1),disclosure:"Experimental original neural ranker. Synthetic teaching data; not a language model or a strength rating."},null,2));
    }
  }
}finally{store.close();}
