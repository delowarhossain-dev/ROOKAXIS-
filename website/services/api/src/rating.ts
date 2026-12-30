export type Rating = {rating:number; deviation:number; volatility:number; games:number};
export const initialRating:Rating={rating:1500,deviation:350,volatility:0.06,games:0};
export function poolFor(control:string) {
  const [minutes,increment]=control.split('+').map(Number), duration=minutes*60+40*increment;
  return duration<180?'bullet':duration<600?'blitz':'rapid';
}
// Glicko-2, one completed game per rating period. All calculations use pre-game ratings.
export function updateRating(player:Rating, opponents:{rating:Rating;score:number}[],tau=0.5):Rating {
  const scale=173.7178, mu=(player.rating-1500)/scale, phi=player.deviation/scale;
  if(!opponents.length)return {...player,deviation:Math.min(350,scale*Math.sqrt(phi*phi+player.volatility**2))};
  let variance=0,change=0;
  for(const opponent of opponents){
    const p=(opponent.rating.rating-1500)/scale,rd=opponent.rating.deviation/scale;
    const g=1/Math.sqrt(1+3*rd*rd/(Math.PI*Math.PI)),e=1/(1+Math.exp(-g*(mu-p)));
    variance+=g*g*e*(1-e);change+=g*(opponent.score-e);
  }
  const v=1/variance,delta=v*change,a=Math.log(player.volatility**2);
  const f=(x:number)=>{const ex=Math.exp(x),base=phi*phi+v+ex;return ex*(delta*delta-phi*phi-v-ex)/(2*base*base)-(x-a)/(tau*tau);};
  let A=a,B:number;
  if(delta*delta>phi*phi+v)B=Math.log(delta*delta-phi*phi-v);
  else {let k=1;while(f(a-k*tau)<0&&k<1000)k++;B=a-k*tau;}
  let fa=f(A),fb=f(B);
  for(let iteration=0;Math.abs(B-A)>0.000001&&iteration<100;iteration++){
    const C=A+(A-B)*fa/(fb-fa),fc=f(C);
    if(fc*fb<=0){A=B;fa=fb;}else fa/=2;
    B=C;fb=fc;
  }
  const sigma=Math.exp(A/2),pre=Math.sqrt(phi*phi+sigma*sigma),post=1/Math.sqrt(1/(pre*pre)+1/v);
  return {rating:1500+scale*(mu+post*post*change),deviation:Math.min(350,scale*post),volatility:sigma,games:player.games+opponents.length};
}
