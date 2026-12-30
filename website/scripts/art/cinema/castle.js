// The last exit. The colour of g2 is the through-line. The losing try is a
// second branch of the same study, including its only legal continuation.
import score from "./score.js";
import { art } from "./graphics.js";
import { clamp, createStage, mix, phase } from "./stage.js";
import { installEtching } from "./engrave.js";

const {schedule,phone,duration,choices,moves}=score;
const {cuts,contacts,trialContacts,kingContact}=schedule;
const canvas=document.querySelector("#picture");
const [stage,D]=await Promise.all([createStage(canvas.width,canvas.height,installEtching),art(canvas,phone,[])]);
const {W,H,g,u,m,shade,line,rect,type,label,reveal,finish}=D;
const sky="#84ecff",sun="#ffaf77",blue=0x49d9f7,orange=0xff8d4e,pi=Math.PI;
const ink="#06121d",paper="#deebf2";
const subjects=["THE BLACK KING","THE POSITION","THE ROOK","THE ESCAPE","REWIND","WHITE TO MOVE",
  "CASTLING","THE KING","THE KNIGHT","BEFORE CASTLING","TWO CHECKS","PLAY THE STUDY"];
const paint=img=>g.drawImage(img,0,0,W,H);
const zone=(x=.687,y=.5,py=.578)=>phone?[.5,py]:[x,y];
const route=(move,at,lift,arc,lean)=>({...move,at,lift,arc,lean});
const attempt=(a,b)=>[route(choices.check,a,.22,.12,-.06),route(choices.escape,b,.29,-.1,.06)];
const mask=(col,x,y,w,h)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();col();g.restore();};

function dark(x=.7,y=.44){
  const grad=g.createRadialGradient(W*x,H*y,0,W*x,H*y,W*(phone?1.04:.67));
  grad.addColorStop(0,"#285274");grad.addColorStop(.38,"#102c47");
  grad.addColorStop(.83,"#07111e");grad.addColorStop(1,"#040910");
  rect(0,0,W,H,grad);
}
function clockwork(x,y,r,t) {
  // Sweep the coarse and fine divisions in opposite directions.
  g.save();g.translate(x,y);
  for(let k=0;k<2;k++){
    const a=(k?-.21:.12)*t+.26+k*1.91, radius=r*(1+.152*k);
    g.lineWidth=u*1.25;
    g.strokeStyle=k?"#78d9ff36":"#9defff7c";
    g.beginPath();g.arc(0,0,radius,a,a+pi*(k?1.54:1.89));g.stroke();
    for(let j=0;j<(k?51:114);j++){
      const at=a+2*pi*j/(k?66:120),c=Math.cos(at),s=Math.sin(at),end=radius+u*(j%6===0?19:5);
      line(c*radius,s*radius,c*end,s*end,sky,1.3*u,j%6===0?.64:.31);
    }
  }
  g.restore();
}
function title(s,a,b,accent=sky,big=false){
  const h=H*(phone?(big?.112:.082):(big?.154:.118));
  const top=phone?(big?.194:.188):(big?.444:.416);
  const max=W*(phone?.86:(big?.425:.385));
  reveal(a,m,H*top,h,phase(s,.01,.52),{max,weight:510});
  reveal(b,m,H*top+h*1.03,h*1.138,phase(s,.132,.71),{max,font:"serif",color:accent});
}
function panel(s,a,b,sub,accent=sky,late=.62) {
  if(phone)shade(0,H*.388,true,"4,12,23",.99);
  else shade(0,W*.604,false,"4,12,23",1);
  title(s,a,b,accent);
  if(sub) {
    if(phone)shade(H,H*.769,true,"4,12,23",.98);
    reveal(sub,m,H*(phone?.876:.73),u*(phone?36:39),phase(s,late,late+.55),
      {max:W*(phone?.86:.383),font:"body",weight:430,color:paper});
  }
}
function frame(t,i) {
  shade(0,.135*H,true,"4,9,18",.87);
  shade(H,.892*H,true,"4,9,18",.88);
  const y=H*(phone?.059:.072),base=H*.941;
  label("ROOKAXIS",m,y,{color:paper});
  label(subjects[i],W-m,y,{align:"right",max:W*.576,color:paper});
  const right=W-m,percent=t/duration;
  line(m,base,right,base,sky,1.5*u,.32);
  line(m,base,mix(m,right,percent),base,sky,3*u);
  for(const cut of cuts) {
    const x=mix(m,right,cut/duration);
    line(x,base-u*5,x,base+u*5,cut<=t?sky:paper,1.5*u,.74);
  }
}
function trace(a,b,n,color=sky,alpha=1){
  if(n<=0)return;
  const end=a.map((v,i)=>mix(v,b[i],n));
  g.save();
  g.lineCap="round";
  line(...a,...end,ink,10*u,.67*alpha);
  line(...a,...end,color,5*u,alpha);
  if(n<1){
    const fl=g.createRadialGradient(...end,0,...end,38*u);
    fl.addColorStop(0,"#fff");fl.addColorStop(.16,color);fl.addColorStop(1,color+"00");
    g.globalCompositeOperation="screen";
    rect(end[0]-38*u,end[1]-38*u,76*u,76*u,fl);
  }
  g.restore();
}
function ring(sq,amount,color=sky,r=.389) {
  if(amount<=0)return;
  const point=a=>stage.project(sq,.027,Math.cos(a)*r,Math.sin(a)*r);
  g.save();
  g.beginPath();g.moveTo(...point(0));
  for(let j=1;j<=64;j++)g.lineTo(...point(amount*2*pi*j/64));
  g.lineWidth=u*8;g.strokeStyle="#09131fbf";g.stroke();
  g.lineWidth=u*4;g.strokeStyle=color;g.stroke();g.restore();
}
function tag(sq,amount,color=sky,x=0,z=0){
  if(amount<=0)return;
  const [a,b]=stage.project(sq,.05,x,z);
  g.save();g.globalAlpha*=amount;
  const size=(phone?29:28)*u;
  rect(a-size*1.03,b-size*.72,size*2.06,size*1.44,ink);
  type(sq,a,b+.33*size,size,{font:"mono",color,align:"center"});
  g.restore();
}
function swipe(t){
  for(const cut of schedule.paper){
    const alpha=phase(t,cut-.255,cut+.265);
    if(alpha===0||alpha===1)continue;
    // A mechanical shutter closes from both sides of the g-file.
    const q=1-Math.abs(alpha*2-1),edge=W*.5*Math.min(1,q*1.26);
    for(const dir of [1,-1]){
      g.save();if(dir===-1){g.translate(W,H);g.rotate(pi);}
      rect(0,0,edge,H,"#11334d");
      for(let i=0;i<10;i++)rect(edge-(2+i*i*1.76)*u,0,(i?1.7:5)*u,H,sky);
      g.restore();
    }
  }
}
function portrait(t,s,p,end=false){
  const cx=phone?.5:.708, cy=phone?.603:.51;
  dark(cx,cy);clockwork(cx*W,cy*H,H*(phone?.244:.345),t);
  const draw=phase(s,-.28,2.62);
  const radius=(end?(phone?12.51:8.62):mix(phone?5.01:3.74,phone?10.83:7.95,draw))+p*.42;
  const height=-.31+4.78*phase(s,-.7,3.52);
  paint(stage.sculpture("k",end?"w":"b",{
    fx:{duo:end,land:phase(s,0,1.24),height},drop:end?0:.13*(1-draw),
    radius,offset:[cx,cy],turn:end?-.39+.71*p:-1.24+1.74*p,tilt:end?-.05+.08*p:.145-.21*p,
    look:[0,end?1.68:mix(2.95,1.74,draw),0],elev:end?10-14*p:mix(16,-4,draw)
  }));
  if(phone)shade(0,H*.363,true,"3,10,17",.885);
  else shade(0,W*.546,false,"3,10,17",.84);
  if(end)title(s,"Your","move.",sky,true);
  else title(s-.18,"The last","exit.",sky,true);
}
function comparison(s,p) {
  // Two independently rendered legal boards, framed to the same scale.
  // Leave four files visible in each half, with a moving overhead camera.
  const top=H*.113,band=H*.374;
  for(let j=0;j<2;j++){
    const color=j?sky:sun;
    const cy=phone?top+band*(.5+j):H*.52;
    const cx=phone?W*.5:W*(.25+.5*j);
    const lit=phase(s,.42+j*.25,1.28+j*.25);
    mask(()=>{
      dark(cx/W,cy/H);
      paint(stage.game({choice:j?"":"check",ply:j?1:0,look:[1.51,.1,2.46],radius:phone?17.84-p*.58:11.51-p*.42,
        az:-3+5*p,elev:72+9*p,offset:[cx/W,cy/H],marks:[["g2",.76*lit,j?blue:orange]]}));
      ring("g2",lit,color);
      if(j)trace(stage.project("g1",.045,0,-.31),stage.project("g2",.045,0,.36),phase(s,1.2,1.94),sky);
      else trace(stage.project("f3",.045,.23,.23),stage.project("g2",.045,-.27,-.27),phase(s,1.2,1.94),sun);
      if(phone){
        shade(0,W*.33,false,"3,12,21",.935);
        reveal(j?"O-O#":"Rf1+",m,cy-H*.01,51*u,phase(s,.07,.63),{color,max:W*.18});
        reveal(j?"Mate":"Kg2",m,cy+H*.041,45*u,phase(s,1.37,2.04),{font:"serif",max:W*.16});
      }else{
        shade(0,H*.37,true,"4,12,23",.935);
        const x=j?W*.5+m:m;
        reveal(j?"O-O#":"Rf1+",x,H*.225,90*u,phase(s,.07,.63),{color,max:W*.15});
        reveal(j?"Checkmate":"Only check",x+W*.145,H*.225,77*u,phase(s,.17,.81),{font:"serif",max:W*.251});
      }
    },phone?0:j*W/2,phone?top+band*j:0,phone?W:W*.5,phone?band:H);
  }
  if(phone)line(0,top+band,W,top+band,sky,2*u,.72);
  else line(W*.5,H*.11,W*.5,H*.88,sky,2*u,.72);
  if(!phone)shade(H,H*.75,true,"4,12,23",.99);
  reveal("Same rook. One less escape.",W*.5,H*(phone?.914:.889),u*(phone?36:48),phase(s,2.37,3.08),
    {font:"body",align:"center",max:W*.815,weight:470});
}
function shot(t,i,s,p){
  dark();
  if(i===0||i===11)portrait(t,s,p,i===11);
  else if(i===1){
    paint(stage.game({look:[1.5,.42,1.54],radius:(phone?7.3:5.48)-.64*p,elev:37-19*p,az:35-42*p,offset:zone(.665,.507,.575),
      focus:{from:["g3",.55],to:["f3",.85],mix:phase(s,.32,2.21),aperture:14}}));
    panel(s,"Four pawns.","One king.","Black is boxed in.");
  }else if(i===2){
    const at=phase(t,8.77,trialContacts[0]),check=phase(t,10.28,11.14);
    paint(stage.game({travel:attempt(at,0),look:[2.17,.36,2.81],radius:(phone?11.96:8.76)-1.42*p,
      az:-17+26*p,elev:36+22*p,offset:zone(.68,.513,.586),marks:[["f1",.18+.27*at,orange],["f2",.49*check,orange]]}));
    trace(stage.project("f1",.04,0,-.34),stage.project("f3",.04,0,.32),check,sun);
    panel(s,"35. Rf1+","Check.", "The rook takes the file.",sun);
  }else if(i===3){
    const arrive=phase(t,13.26,trialContacts[1]),show=phase(s,.04,.58);
    paint(stage.game({travel:attempt(1,arrive),look:[2,.27,2.32],radius:(phone?9.12:7.25)-p*.59,
      az:-13+28*p,elev:57-20*p,offset:zone(.68,.512,.581),marks:[["g2",.72*show,orange]]}));
    ring("g2",show,sun);
    tag("g2",phase(s,.25,.8),sun,.73,0);
    panel(s,"35… Kg2","An exit.","The white king is too far away.",sun,.97);
  }else if(i===4){
    const q=1-phase(t,16.47,17.31),r=1-phase(t,17.34,18.29);
    paint(stage.game({travel:attempt(r,q),look:[1.23,.11,2.21],radius:(phone?14.74:11.63)+.81*p,
      az:19-24*p,elev:41+32*p,offset:zone(.674,.477,.586)}));
    panel(s,"Back to","move 35.");
  }else if(i===5){
    const show=phase(s,.44,1.23);
    paint(stage.game({look:[.74,0,2.19],radius:(phone?16.84:12.6)-.41*p,elev:79+5*p,
      az:-4+4*p,offset:zone(.66,.492,.578),marks:[["g2",.57*show,orange]]}));
    ring("g2",show,sun);tag("g2",show,sun);
    panel(s,"Mate","in one?","White can still castle.");
  }else if(i===6){
    const king=phase(t,23.34,kingContact),rook=phase(t,24.73,contacts[0]);
    const follow=phase(t,24.42,25.31)*(1-phase(t,25.42,26.52));
    paint(stage.game({travel:[route(moves[0],king,.28,-.08,.058),route(choices.check,rook,1.84,.39,-.1)],
      look:[2.06,.73+(phone?.12:.32)*follow,3.38],radius:(phone?11.06:8.13)-.51*Math.sin(pi*p)+(phone?.5:1.04)*follow,
      az:-28+43*p,elev:26-13*Math.sin(pi*p)+11*p,
      offset:zone(.677,.55,.615),marks:[["g1",.44*king,blue],["f1",.52*rook,blue]]}));
    panel(s,"35. O-O#","Castling.","King to g1. Rook to f1.",sky,1.38);
  }else if(i===7){
    const hit=phase(s,.09,.91),guard=phase(s,1.23,2.19);
    paint(stage.game({ply:1,look:[1.996,.24,2.41],radius:(phone?10.37:7.74)-.33*p,elev:55+18*p,az:-9+18*p,
      offset:zone(.677,.471,.564),marks:[["f2",.51*hit,blue],["g2",.74*guard,blue]]}));
    trace(stage.project("f1",.03,0,-.32),stage.project("f3",.03,0,.34),hit);
    trace(stage.project("g1",.03,0,-.34),stage.project("g2",.03,0,.34),guard);
    ring("g2",guard);tag("g2",guard);
    panel(s,"This time,","no exit.","The king covers g2.",sky,1.06);
  }else if(i===8){
    const jump=phase(s,.24,1.31),lock=phase(s,1.92,2.8);
    paint(stage.game({ply:1,look:[.68,.13,2.14],radius:(phone?16.37:12.67)-.61*p,elev:64+16*p,az:8-9*p,
      offset:zone(.681,.49,.571),marks:[["e2",.64*jump,blue],["f2",.39,blue],["f4",.54*lock,blue],["g2",.53,blue],
        ...["e3","e4","g3","g4"].map(sq=>[sq,.41*lock,orange])]}));
    trace(stage.project("c1",.04,.31,-.15),stage.project("e2",.04,-.29,.15),jump);
    ring("e2",jump);tag("e2",jump);tag("f4",lock);
    panel(s,"The knight","guards e2.","The rook covers f2 and f4.");
  }else if(i===9){
    const files=["e1","f1","g1","h1"];
    paint(stage.game({look:[1.97,.32,3.45],radius:(phone?12.92:8.8)-.46*p,
      az:-7+14*p,elev:43+17*p,offset:zone(.683,.51,.597),
      marks:files.map((sq,k)=>[sq,.49*phase(s,.12+.34*k,.68+.34*k),blue])}));
    files.forEach((sq,k)=>tag(sq,phase(s,.21+.34*k,.67+.34*k),sky,0,.62));
    panel(s,"Clear path.","Safe king.","King and rook have never moved.");
  }else if(i===10)comparison(s,p);
  frame(t,i);swipe(t);
}

let last=-1;
window.paint=seconds=>{
  const t=Math.min(duration-.0001,Math.max(0,Number(seconds)||0));
  if(last===t)return;
  const i=cuts.findIndex((start,index)=>t>=start&&t<cuts[index+1]);
  const s=t-cuts[i];
  g.save();shot(t,i,s,clamp(s/(cuts[i+1]-cuts[i])));finish(t);g.restore();
  last=t;
};
window.still=(time,quality=.97)=>{
  window.paint(time);return canvas.toDataURL("image/jpeg",quality).split(",")[1];
};
window.paint(window.readFrameTime?.()??0);
window.__filmReady=true;
