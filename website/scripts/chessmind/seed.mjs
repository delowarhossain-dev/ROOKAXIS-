import { Chess,DEFAULT_POSITION } from "chess.js";
import { random } from "./policy.mjs";

/** Original procedural teaching trajectories. These are synthetic examples
 * from a simple hand-authored teacher, never human game or strength evidence. */
export function seedGames(count=64,seed=2912){
  const rng=random(seed),values={p:1,n:3,b:3,r:5,q:9,k:0},games=[];
  for(let n=0;n<count;n++){
    const board=new Chess(),moves=[];
    for(let ply=0;ply<22&&!board.isGameOver();ply++){
      const rows=board.moves({verbose:true}).map(move=>{
        const central=1-(Math.abs(move.to.charCodeAt(0)-100.5)+Math.abs(Number(move.to[1])-4.5))/7;
        const early=ply<14;
        const score=(values[move.captured]||0)*1.5+(move.promotion?8:0)+(move.san.includes("#")?50:move.san.includes("+")?.4:0)+central*.6+
          (move.san.startsWith("O-O")?1.5:0)+(early&&["b","n"].includes(move.piece)&&["1","8"].includes(move.from[1])?1.3:0)+
          (move.piece==="p"&&["d","e"].includes(move.to[0])?.8:0)-(early&&move.piece==="q"?.9:0);
        return {move,weight:Math.exp(Math.min(10,score)/(n%4===0?1.5:.55))};
      });
      let choice=rng()*rows.reduce((sum,row)=>sum+row.weight,0),selected=rows.at(-1);
      for(const row of rows){choice-=row.weight;if(choice<=0){selected=row;break;}}
      const move=selected.move;board.move({from:move.from,to:move.to,promotion:move.promotion});moves.push(move.lan);
    }
    games.push({id:"synthetic-"+n,sourceId:"seed:original-teacher-v1",start:DEFAULT_POSITION,moves});
  }
  return games;
}
