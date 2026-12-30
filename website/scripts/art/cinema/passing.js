// The vanishing pawn • black lacquer, amber light and one mating move.
// Match cut from the glass pawn to its real square, then travel down rank 5.
import info from "./score.js";
import { createStage, phase, mix, ease, clamp } from "./stage.js";
import { art, ivory } from "./graphics.js";
import { installDust } from "./dust.js";

const canvas=document.querySelector("#picture");
const {phone,duration,schedule,moves}=info;
const {cuts,contacts}=schedule;
const [stage,D]=await Promise.all([
  createStage(canvas.width,canvas.height,installDust),art(canvas,phone,[])
]);
const {W,H,u,m,g,rect,shade,type,label,reveal,line,track,finish}=D;
const gold="#ffc878",brass="#ffbf66",amber=0xffaa36,ice="#a6ebe4";
const pi=Math.PI;
const parts=[
  "THE FIFTH RANK","THE ROOK","BLACK TO MOVE","WHITE TO MOVE","THE MISSED SQUARE",
  "EN PASSANT","THE CAPTURE","THE FIFTH RANK","DISCOVERED CHECK","THE KING","CHECKMATE","FILM STUDIES"
];
const zone=(x,y=.54,py=.59)=>phone?[.5,py]:[x,y];
const paint=img=>g.drawImage(img,0,0,W,H);
const game=opts=>paint(stage.game(opts));
const phaseAt=(s,at,span=.57)=>phase(s,at,at+span);

function night(t,x=.68,y=.47) {
  const wash=g.createRadialGradient(W*x,H*y,0,W*x,H*y,W*(phone?.82:.58));
  wash.addColorStop(0,"#58422f");wash.addColorStop(.25,"#2d2420");
  wash.addColorStop(.63,"#151415");wash.addColorStop(1,"#080a0d");
  rect(0,0,W,H,wash);
  // Defocused warm motes occupy the set behind the sculpture.
  for(let i=0;i<92;i++){
    const a=Math.sin(i*891.42+t*.07);
    const xx=W*((Math.sin(i*22.4)*.5+.5)+a*.074),yy=H*((Math.abs(Math.cos(i*i+8))+2-t*.016)%1.1);
    const r=(1+9*Math.pow(.5+.5*Math.sin(i*5.45),4))*u;
    const spot=g.createRadialGradient(xx,yy,0,xx,yy,r);
    spot.addColorStop(0,"rgba(255,201,121,"+(.12+.12*a)+")");spot.addColorStop(1,"rgba(255,212,160,0)");
    rect(xx-r,yy-r,r*2,r*2,spot);
  }
}
function edge(top=true,bottom=true) {
  if(top)shade(0,H*.128,true,"7,9,12",.91);
  if(bottom)shade(H,H*(lowerThird?.778:.881),true,"7,8,9",lowerThird?.957:.68);
}
function veil() {
  if(phone)shade(0,H*.45,true,"8,9,12",.98);
  else shade(0,W*.581,false,"8,9,12",1);
}
function title(s,a,b,{max=phone?.867:.405,y=phone?.196:.425,size=phone?.09:.122,colour=gold,delay=0}={}){
  const x=m,h=H*size;
  reveal(a,x,H*y,h,phaseAt(s,delay),{max:W*max,weight:520});
  reveal(b,x,H*y+h*1.06,h*1.19,phaseAt(s,delay+.115),{max:W*max,font:"serif",color:colour});
}
let lowerThird;
function footer(s,str,at=.34,max=.868){
  lowerThird=()=>reveal(str,m,H*.888,(phone?38:42)*u,phaseAt(s,at),{font:"body",weight:485,max:W*max});
}
function matte(t,i){
  edge();
  lowerThird?.();
  lowerThird=null;
  const y=H*(phone?.061:.074),n=i+1;
  const size=17*u;
  rect(m,y-size*.87,size,size,gold);
  label("ROOKAXIS",m+size*1.8,y,{color:ivory});
  label(parts[i],W-m,y,{align:"right",max:W-m*2-205*u,color:ivory});
  const base=.944*H, span=W-2*m;
  line(m,base,W-m,base,ivory,1.5*u,.3);
  line(m,base,m+span*t/duration,base,brass,3.5*u);
  cuts.forEach((cut,j)=>{
    const x=m+span*cut/duration;
    line(x,base-u*5,x,base+u*5,n>j?gold:ivory,1.5*u,n>j?1:.53);
  });
}
// Markers are projected through the current Three camera. Their corners
// cling to a square through the crane, the roll and the pullback.
function bracket(square,opacity,color=gold,r=.411,wide=4) {
  if(opacity<=0)return;
  for(const x of [-1,1])for(const z of [-1,1]){
    const corner=stage.project(square,.024,r*x,r*z);
    for(const [a,b] of [[r*x*.46,r*z],[r*x,r*z*.46]]){
      const end=stage.project(square,.024,a,b);
      line(...corner,...end,"#100e0e",(wide+4)*u,.44*opacity);
      line(...corner,...end,color,wide*u,opacity);
    }
  }
}
function pin(square,txt,amount,color=gold,delta=[0,0]){
  if(amount<=0)return;
  const p=stage.project(square,.04,delta[0],delta[1]);
  g.save();
  g.translate(...p);g.globalAlpha*=amount;
  const size=(phone?26:24)*u;
  rect(-size*1.17,-size*.81,size*2.34,size*1.58,"#13110fed");
  type(txt,0,size*.346,size,{align:"center",font:"mono",color});
  g.restore();
}
function glow(x,y,r,strength){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,"rgba(255,227,164,"+strength+")");
  grad.addColorStop(.18,"rgba(255,165,49,"+strength*.51+")");
  grad.addColorStop(1,"rgba(255,154,55,0)");
  g.save();g.globalCompositeOperation="screen";rect(x-r,y-r,r*2,r*2,grad);g.restore();
}
function ray(from,to,amount,alpha=1) {
  if(amount<=0)return;
  const [x,y]=stage.project(from,.035,.26,0),b=stage.project(to,.035,-.29,0);
  const ax=mix(x,b[0],amount),ay=mix(y,b[1],amount);
  g.save();g.lineCap="round";
  line(x,y,ax,ay,"#200d04",12*u,alpha*.4);
  line(x,y,ax,ay,"#ff942e",9*u,alpha);
  line(x,y,ax,ay,"#fff8e3",3*u,alpha);
  if(amount<1)glow(ax,ay,H*.14,.92);
  g.restore();
}
function seam(t){
  for(const [i,cut] of schedule.paper.entries()){
    const p=(t-cut+.22)/.44;
    if(p<=0||p>=1)continue;
    const a=2*ease(p)-1;
    g.save();
    g.translate(W*(i%2?.5-1.34*a:.5+1.34*a),H*.5);g.rotate(-.115);
    const width=1.21*W;
    const grad=g.createLinearGradient(-width/2,0,width/2,0);
    grad.addColorStop(0,"#b06621");grad.addColorStop(.12,"#f5bb69");grad.addColorStop(.86,"#ffebbb");grad.addColorStop(1,"#db963c");
    rect(-width/2,-H,width,H*2,grad);
    for(const d of [-1,1])for(let j=1;j<=4;j++){
      rect(d*(width/2+j*j*4*u),-H,2.5*u,H*2,gold);
    }
    g.restore();
  }
}
function opening(t,s,p){
  const zoom=phase(s,-.46,2.21),settle=phase(s,1.38,4.64);
  const cx=phone?.5:.71,cy=phone?.599:.51;
  night(t,cx,cy);
  // The ring marks are etched behind the object, never painted over it.
  for(let i=0;i<3;i++){
    const radius=H*((phone?.22:.34)+.032*i)*(.86+zoom*.14);
    const angle=-1.2+i*1.38+.56*t;
    g.strokeStyle=i===0?"#ffce8652":"#ffe7b22e";
    g.lineWidth=1.25*u;g.beginPath();
    g.arc(W*cx,H*cy,radius,angle,angle+pi*(1.94-i*.07));g.stroke();
    const x=cx*W+Math.cos(angle)*radius,y=cy*H+Math.sin(angle)*radius;
    glow(x,y,12*u,.53);
  }
  const amount=.545*(1-phase(s,-.5,3.24))+.015+.192*phase(s,3.17,4.71);
  paint(stage.sculpture("p","b",{
    look:[0,mix(1.25,1.52,zoom),0],offset:[cx,cy],fx:{time:t,amount},
    turn:-1.1+.82*p,tilt:.126-.12*settle,drop:.02*Math.sin(pi*p),
    radius:mix(phone?6:3.97,phone?10.48:7.61,zoom)+p*.29,elev:mix(-9,8,p)
  }));
  if(!phone)shade(0,W*.54,false,"7,9,11",.84);
  else shade(0,H*.34,true,"7,9,11",.86);
  title(s,"The vanishing","pawn.",{size:phone?.091:.126,y:phone?.203:.459,delay:.19,max:phone?.89:.461});
}
function travel(t,i,s,p){
  const contact=i===2?contacts[0]:contacts[1];
  const move=moves[i===2?0:1];
  const progress=clamp(.9+(t-contact)/(i===2?1.93:2.92));
  const first=i===2;
  if(first){
    game({action:0,progress,look:[-.17,.26,-1.485],radius:(phone?9.81:7.94)-p*.66,
      elev:61-20*p,az:-25+32*p,offset:zone(.674,.484,.569),
      marks:[["d7",.34],["d6",.68*phaseAt(s,.52),amber],["d5",.15+.44*phaseAt(s,1.82),amber]]});
    bracket("d6",phaseAt(s,.61));bracket("d5",phaseAt(s,1.86),ivory);
    pin("d6","d6",phaseAt(s,.77),gold,[-.72,0]);pin("d5","d5",phaseAt(s,1.95),ivory,[-.72,0]);
    veil();
    title(s,move.number+"… "+move.san,"Two squares.",{size:phone?.079:.115});
    footer(s,"The pawn crosses d6.",1.34);
  }else{
    // Exclude the normal capture animation. The falling shell is on d5,
    // while the moving white pawn lands one rank beyond it on d6.
    const dissolve=phase(s,.95,3.82);
    game({action:1,progress,look:[-.141,.37,-.94],radius:(phone?6.51:4.88)-.66*Math.sin(pi*p)+p*.46,
      elev:24+18*p,az:-31+52*p,offset:zone(.641,.53,.568),hide:[move.taken],
      focus:{from:["d5",.364],to:["d6",.28],mix:phase(s,2.19,3.52),aperture:13},
      fx:{square:move.taken,time:t,amount:dissolve},
      marks:[["d6",.41,amber],["e5",.25,amber]]});
    bracket(move.to,phaseAt(s,.2),ivory);
    if(dissolve>.02&&dissolve<.93){
      const center=stage.project(move.taken,.57-.33*dissolve);
      glow(...center,H*.16,.38*Math.sin(dissolve*pi));
    }
    veil();
    title(s,"En","passant.",{max:phone?.76:.31,size:phone?.084:.115});
    footer(s,"Land on d6. Take the pawn on d5.",1.59);
  }
}
function shot(t,i,s,p) {
  night(t);
  if(i===0) opening(t,s,p);
  else if(i===1){
    // At board height the far king sits beyond the pawn.
    game({ply:0,look:[-1.99,.41,-.56],radius:phone?7.34-.38*p:5.74-.31*p,az:-57-12*p,
      focus:{from:["a5",.54],to:["e5",.38],mix:phase(p,.39,.86),aperture:16},
      elev:13+6*p,offset:phone?[.627-.046*p,.539]:[.677,.513],marks:[["e5",.35,amber]]});
    veil();
    title(s,"A rook","on a5.",{size:phone?.085:.117});
    footer(s,"Its own pawn blocks the fifth rank.",.17);
  }else if(i===2||i===5) travel(t,i,s,p);
  else if(i===3){
    const show=phaseAt(s,.32,.85);
    game({ply:1,look:[0,.2,-.76],radius:phone?20.56-p:13.72-.53*p,az:-5+4*p,
      elev:68+9*p,offset:zone(.5,.54,.57),marks:[["e5",.4*show,amber],["d5",.4*show,amber]]});
    for(const sq of ["d5","e5"]) bracket(sq,show);
    for(const sq of ["a5","h5"]) pin(sq,sq,show,ivory,[0,-1.08]);
    shade(0,H*.33,true,"6,8,9",.914);
    reveal("Mate in one?",m,H*(phone?.226:.23),H*(phone?.095:.11),phaseAt(s,.03),{max:W*.88});
    footer(s,"Two pawns stand in the way.",.44);
  }else if(i===4){
    const fade=phaseAt(s,.35);
    game({ply:1,look:[-.04,.22,-1.38],radius:(phone?9.24:7.86)-.27*p,az:8-10*p,
      elev:55+8*p,offset:zone(.673,.515,.585),
      fx:{square:"d6",time:t,ghost:true,strength:.96*fade},
      marks:[["d6",.92*fade,0x371806],["d5",.41,amber]]});
    bracket("d6",fade);
    for(const [j,sq] of ["d7","d6","d5"].entries())pin(sq,sq,phaseAt(s,.17+.18*j),j===1?gold:ivory,[-.77,0]);
    veil();
    title(s,"Remember","d6.",{size:phone?.081:.11});
    footer(s,"Capture there on this turn only.",.86);
  }else if(i===6){
    const e=phaseAt(s,.22),d=phaseAt(s,.63);
    game({ply:2,look:[-.07,.21,-.89],radius:phone?7.76:6.46,elev:72+13*p,az:9-9*p,
      offset:zone(.667,.532,.575),marks:[["e5",.48*e,amber],["d5",.48*d,amber]]});
    bracket("e5",e);bracket("d5",d);
    pin("e5","e5",e);pin("d5","d5",d);
    pin("d6","d6",d,ivory,[-.69,0]);
    veil();
    title(s,"Two squares","clear.",{size:phone?.08:.118});
  }else if(i===7){
    game({ply:2,look:[-2.32,.388,-.51],radius:phone?mix(6.87,5.9,p):mix(5.82,5.26,p),az:phone?-57-13*p:-53-15*p,elev:11+2*p,
      offset:phone?[.524-.101*p,.51]:[.486,.535],focus:{from:["a5",.54],to:["h5",.73],mix:phase(p,.24,.89),aperture:16},
      fx:{light:phaseAt(s,.26,1.83)}});
    shade(H,H*.72,true,"10,9,6",.91);
    footer(s,"The rook never moved.",.04);
  }else if(i===8){
    const f=phaseAt(s,.08,1.41);
    game({ply:2,look:[0,.16,-.84],radius:phone?19.59:11.24,elev:68+9*p,az:4-4*p,
      offset:zone(.5,.535,.549),marks:[["a5",.57,amber],["h5",.74*f,0xff662d]]});
    ray("a5","h5",f);bracket("h5",phaseAt(s,1.14),gold);
    pin("a5","a5",phaseAt(s,.19),ivory,[0,-1.08]);pin("h5","h5",phaseAt(s,1.29),gold,[0,-1.08]);
    shade(0,H*.338,true,"8,9,11",.971);
    reveal("Discovered check.",m,H*.225,H*(phone?.083:.107),phaseAt(s,.01),{max:W*.89});
  }else if(i===9){
    const a=phaseAt(s,.1),b=phaseAt(s,1.44),c=phaseAt(s,2.65);
    game({ply:2,look:[2.94,.27,-1.035],radius:phone?13.3:10.35,
      elev:69+7*p,az:-9+6*p,offset:zone(.702,.51,.602),
      marks:[["g6",.68*a,0x7bdcd3],["h6",.68*a,0x7bdcd3],["g4",.49*b,amber],["h4",.49*b,amber],["g5",.42*c,0xf26639]]});
    for(const sq of ["g6","h6"]){
      track(stage,"g7",sq,a,{color:ice,fade:a});
      bracket(sq,a,ice);
    }
    for(const sq of ["g4","h4"])bracket(sq,b);
    bracket("g5",c,ivory);ray("f5","h5",c);
    veil();title(s,"No","escape.",{size:phone?.082:.121});
    footer(s,s<2.15?"White guards g6 and h6.":"Black blocks g4 and h4.",s<2.15?.16:2.15);
  }else if(i===10){
    game({ply:2,look:[3.16,.53,-.395],radius:(phone?6.93:5.45)-.52*p,
      elev:28-12*p,az:-34-13*p,offset:zone(.735,.485,.543),marks:[["h5",.61,0xe46728]],
      focus:{from:["g4",.43],to:["h5",.72],mix:phase(p,0,.36),aperture:19}});
    veil();
    title(s,moves[1].number+". "+moves[1].san,"Checkmate.",{size:phone?.077:.111,max:phone?.825:.291});
  }else{
    const q=phase(s,-.42,3.55);
    night(t,phone?.49:.7,.51);
    paint(stage.sculpture("r","w",{look:[0,1.29,0],radius:(phone?10.26:7.0)+q*.54,
      elev:-1+14*q,turn:.29+1.03*p,tilt:-.112+.097*q,offset:zone(.705,.508,.571)}));
    if(!phone)veil();
    title(s,"Your","move.",{size:phone?.086:.129});
    footer(s,"Play from 24…d5 in Film studies.",.67);
  }
  matte(t,i);
  seam(t);
}

let last=-1;
window.paint=seconds=>{
  const time=Math.min(duration-.0001,Math.max(0,Number(seconds)||0));
  if(time===last)return;
  const i=cuts.findIndex((at,index)=>time>=at&&time<cuts[index+1]);
  const s=time-cuts[i];
  g.save();
  shot(time,i,s,clamp(s/(cuts[i+1]-cuts[i])));
  finish(time);
  g.restore();
  last=time;
};
window.still=(t,quality=.97)=>{
  window.paint(t);return canvas.toDataURL("image/jpeg",quality).split(",")[1];
};
window.paint(window.readFrameTime?.()??0);
window.__filmReady=true;
