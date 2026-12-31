// Counterpoint. Shoot from Black's side. The first rank runs left to right.
import score from "./score.js";
import { art } from "./graphics.js";
import { clamp, createStage, mix, phase } from "./stage.js";
import { mechanism } from "./instrument.js";

const {duration,phone,schedule}=score;
const {cuts,contacts,trialContacts}=schedule;
const [check,block,take]=trialContacts;
const [leap]=contacts;
const canvas=document.querySelector("#picture");
const [stage,D]=await Promise.all([createStage(canvas.width,canvas.height,mechanism),art(canvas,phone,[])]);
const {W,H,g,u,m,shade,line,rect,type,reveal,finish}=D;
const warm="#ffc36b",high="#82ffe3",paper="#fff5db",red="#ff947a",ink="#180e0c";
const gold=0xffa52d,green=0x36ffcb,rust=0xee5f44,pi=Math.PI;
const subjects=["THE INSTRUMENT","BLACK TO PLAY","THE FIRST RANK","ONE CHECK","THE BLOCK",
  "MATE IN TWO","RESET","BLACK TO PLAY","THE LEAP","THE ROOK","THE KNIGHT",
  "TWO CHECKS","CHECKMATE","PLAY THE STUDY"];
const zone=(x=.677,y=.527,py=.569)=>phone?[.5,py]:[x,y];
const paint=img=>g.drawImage(img,0,0,W,H);
const play=(start,hit,t)=>clamp(.9*(t-start)/(hit-start));
const bass=(amount,t,to="a1",weight=1,from="h1")=>({from,to,amount,t:Math.max(0,t),weight});
const treble=(amount,t,weight=1)=>({from:"b3",to:"a1",high:true,amount,t:Math.max(0,t),weight});
function game({bass,treble,...opts}){
  paint(stage.game({az:180,offset:zone(),...opts,fx:bass||treble?{board:true,bass,treble}:undefined}));
}
function ground(x=.64,y=.45,light=1){
  const grad=g.createRadialGradient(W*x,H*y,0,W*x,H*y,W*(phone?.88:.58));
  grad.addColorStop(0,light?"#b45330":"#5c2b1c");
  grad.addColorStop(.42,light?"#502417":"#361912");
  grad.addColorStop(.85,"#190e0d");grad.addColorStop(1,"#0f0908");
  rect(0,0,W,H,grad);
}
function legend(text,x,y,color=paper,align="left",max=.56*W){
  type(text,x,y,(phone?26:24)*u,{font:"mono",space:.065,max,color,align});
}
// Two fixed ends and a short transient wave carry the same rhythm as the
// vibrating cords. Keep the score at the edge, away from the playable squares.
function scoreline(t,x,y,width,color,at,weight=1) {
  const age=Math.max(0,t-at),amp=age?Math.exp(-age*.96)*10*u:0;
  g.save();g.lineWidth=1.55*u;g.strokeStyle=color;g.globalAlpha*=weight;
  g.beginPath();g.moveTo(x,y);
  for(let j=1;j<=142;j++){
    const p=j/142;
    const w=Math.sin(p*pi)*Math.sin(p*24-age*21)+.54*Math.sin(3*p*pi)*Math.sin(p*38+age*24);
    g.lineTo(x+p*width,y+amp*w);
  }
  g.stroke();g.restore();
}
function rails(i,t){
  shade(0,.129*H,true,"15,7,6",.958);
  shade(H,.888*H,true,"15,7,6",.95);
  const y=H*(phone?.061:.073),base=H*.944;
  legend("ROOKAXIS",m,y);
  legend(subjects[i],W-m,y,paper,"right");
  const triggers=[.68,4.01,check,block,take,leap,34,38.4,42.69,44.76,48.08,52.63];
  const note=triggers.filter(v=>v<=t).at(-1)??.68;
  scoreline(t,m,base,W-2*m,warm,note,.46);
  const x=mix(m,W-m,t/duration);
  line(m,base,x,base,paper,2*u,.82);
  rect(x-3*u,base-6*u,6*u,12*u,warm);
}
function copy(s,first,second,sub,accent=warm,wide=false){
  if(phone)shade(0,H*.367,true,"16,8,6",.989);
  else shade(0,W*.554,false,"16,8,6",.998);
  const top=phone?.177:.402;
  const h=H*(phone?.072:wide?.108:.124);
  const max=W*(phone?.848:wide?.363:.392);
  reveal(first,m,H*top,h,phase(s,-.17,.39),{weight:544,color:paper,max});
  reveal(second,m,H*top+h*1.057,h*1.166,phase(s,.036,.552),{font:"serif",color:accent,max});
  if(!sub)return;
  if(phone)shade(H,H*.772,true,"16,8,6",.991);
  reveal(sub,m,H*(phone?.877:.712),u*(phone?37:42),phase(s,.345,.84),
    {font:"body",weight:435,max:W*(phone?.868:.378),color:paper});
}
function tag(square,a,col=warm,dx=0,dz=.563){
  if(a<=0)return;
  const [x,y]=stage.project(square,.035,dx,dz);
  const size=(phone?31:29)*u;
  g.save();g.globalAlpha*=a;
  rect(x-size*.994,y-size*.721,size*1.988,size*1.442,ink);
  type(square,x,y+size*.332,size,{font:"mono",space:.03,color:col,align:"center"});
  g.restore();
}
function rim(square,amount,color,r=.424) {
  if(!amount)return;
  const centre=a=>stage.project(square,.029,Math.cos(a)*r,Math.sin(a)*r);
  g.save();g.beginPath();g.moveTo(...centre(0));
  for(let k=1;k<=64;k++)g.lineTo(...centre(2*pi*amount*k/64));
  g.lineWidth=8*u;g.strokeStyle="#160a09ba";g.stroke();
  g.lineWidth=3.9*u;g.strokeStyle=color;g.stroke();g.restore();
}
function mechanismShot(i,t,s,p){
  const last=i===13,macro=i===0;
  const time=last?s:t;
  ground(phone?.51:.701,.418);
  const crane=phase(t,.84,3.41);
  const tour=last?1-p:p;
  paint(stage.sculpture("n","b",macro?{
    look:[1.73-.515*crane,-.056+.09*p,1.023-.21*crane],elev:15.4+8.7*p,
    radius:1.57+.21*p+crane*1.71,angle:28,az:53-57*p,roll:-16+14*p,
    offset:[.5,.447],fx:{time},turn:1.38,
    focus:{from:[[1.73,-.085,1.024]],to:[[1.07,.115,1.024]],mix:crane,aperture:29}
  }:{
    look:[0,1.38,0],elev:14-11*tour,az:28-45*tour,radius:(phone?10.92:8.79)-.35*tour,
    offset:zone(.691,.529,.618),fx:{time,last},turn:1.75+.49*tour,
    focus:{from:[[0,1.76,.23]],aperture:17}
  }));
  if(macro){
    shade(H,H*.596,true,"13,7,6",.95);
    const unit=phone?.068:.09;
    reveal("One string.",m,H*.826,H*unit,phase(s,.09,.647),{font:"serif",color:warm,max:.71*W});
    scoreline(t,m,H*.861,W*(phone?.776:.399),warm,.68,.9);
  }else{
    if(phone)shade(0,H*.402,true,"16,9,8",.967);
    else shade(0,W*.635,false,"14,8,7",.976);
    const h=H*(phone?.111:.17),y=H*(phone?.193:.429);
    const max=W*(phone?.816:.437);
    reveal(last?"Your":"Counter",m,y,h,phase(s,-.05,.54),{max,color:paper,weight:504});
    reveal(last?"move.":"point.",m,y+h*.997,h*1.192,phase(s,.097,.715),{max,font:"serif",color:last?high:warm});
    if(!phone){
      scoreline(t,m,H*.732,W*.32,warm,last?52.63:3.28);
      scoreline(t,m,H*.748,W*.32,high,last?52.63:4.01);
    }
  }
}
function reset(s,p){
  const wind=phase(s,.12,2.33);
  ground(.51,.41,0);
  paint(stage.sculpture("n","b",{turn:2.24+wind*.44,fx:{time:7.2-7.18*wind},
    look:[-.61,1.46,-.65],az:38-64*p,elev:14-8*p,roll:-22+22*wind,
    radius:(phone?5.85:4.59)+1.2*Math.sin(pi*p),offset:[.5,.49]}));
  shade(H,.46*H,true,"11,5,4",.987);
  const moves=["29… Nd3+","30. Rf1","30… Rxf1#"];
  moves.forEach((v,i)=>{
    const a=1-phase(s,.36+(2-i)*.455,.74+(2-i)*.455);
    const x=W*(.5+(phone?.3:.25)*(i-1));
    type(v,x,H*.811+(1-a)*51*u,phone?51*u:76*u,{alpha:a,align:"center",max:W*.265,color:paper,space:-.046});
    line(x-.105*W,.843*H,x+(-.105+.21*a)*W,.843*H,warm,2.2*u,a);
  });
  const a=phase(s,1.4,1.88);
  type("One move sooner?",.5*W,.81*H,phone?76*u:98*u,{alpha:a,align:"center",font:"serif",max:.836*W,color:warm});
}
// Keep the actual mating position fixed. The two dotted suggestions stop at
// crossed dampers instead of animating illegal moves as if they were legal.
function defences(s,p){
  const change=phase(s,2.066,2.477);
  const second=s>=2.3;
  const v=second?s-2.3:s;
  const cover=phase(v,-.02,.51)*(1-phase(v,1.973,2.36));
  const from=second?"a2":"f2",to=second?"b3":"f1";
  game({ply:1,look:[-.025,.249,2.49],radius:(phone?19.33:10.69)-.29*p,
    az:180,elev:76+6*p,offset:[.5,phone?.55:.588],
    bass:bass(1,s-2.56,"a1",.46+1.45*change),treble:treble(1,s-.44,1.98-1.42*change),
    marks:[["b3",.54*(1-change),green],["c1",.46*change,gold],["a1",.55,second?gold:green],[to,.72*cover,rust]]});
  shade(0,H*(phone?.44:.373),true,"17,8,7",.998);
  shade(H,H*(phone?.677:.743),true,"17,8,7",.997);
  const a=stage.project(from,.028),b=stage.project(to,.04);
  // The pawn is shown with a hypothetical capture, ending over the knight's
  // base. Use a contrasting outline so the cross reads on the dark piece.
  if(cover>0){
    g.save();g.globalAlpha=cover;
    g.setLineDash([9*u,8*u]);
    line(...a,...b,"#0a0808",11*u);line(...a,...b,paper,5*u);
    g.restore();
    const r=(phone?19:28)*u*phase(v,.18,.46);
    g.save();g.globalAlpha=cover;g.lineCap="round";
    for(const side of [-1,1]){
      const [x,y]=b;
      line(x-r,y-r*side,x+r,y+r*side,ink,16*u);
      line(x-r,y-r*side,x+r,y+r*side,red,8*u);
    }
    g.restore();
  }
  const alpha=(1-phase(v,2.01,2.34))*phase(v,-.15,.19);
  const t1=second?"Take the knight?":"Block the rook?";
  const t2=second?"The rook still checks.":"The knight still checks.";
  const hue=second?warm:high;
  type(t1,.5*W,H*(phone?.243:.231),H*(phone?.083:.103),{align:"center",color:paper,weight:529,max:W*.86,alpha});
  type(t2,.5*W,H*(phone?.834:.871),H*(phone?.079:.087),{align:"center",font:"serif",color:hue,max:W*.868,alpha});
}
function crossing(t){
  // A plucked string, seen edge-on, briefly occludes the cut to the board.
  const nearest=[7.2,21.6,24,42.2,47,51.8].find(at=>Math.abs(t-at)<.22);
  if(!nearest)return;
  const q=(t-nearest)/.22,side=nearest===21.6||nearest===47?-1:1;
  const c=nearest===42.2||nearest===47?high:warm;
  g.save();g.translate(.5*W,H*(.5+.76*side*q));g.rotate(.068*side);
  for(let j=0;j<3;j++){
    const gap=H*(j-1)*.041;
    const strength=(1-q*q)*(.66-.21*Math.abs(1-j));
    g.globalAlpha=strength;
    g.beginPath();g.moveTo(-W,gap);
    g.quadraticCurveTo(-.1*W,gap+Math.sin(q*3.99+j)*.152*H,W,gap);
    g.strokeStyle=c;g.lineWidth=u*(j===1?10:2.7);g.stroke();
  }
  g.restore();
}
function shoot(i,t,s,p){
  ground(.64,.32,0);
  if(i===0||i===1||i===13)mechanismShot(i,t,s,p);
  if(i===2){
    const dolly=phase(s,-.354,4.14),d=phase(s,1.38,3.74);
    game({look:[2.06-3.67*dolly,.56,3.37],az:235-41*p,elev:16+13*p,
      radius:(phone?7.9:5.54)+p*.59,roll:-6+6*dolly,offset:zone(.65,.547,.545),
      focus:{from:["h1",.51],to:["c1",.61],mix:phase(s,.48,2.8),aperture:25},
      marks:[["c1",d*.53,gold]],bass:bass(phase(s,.04,2.5),s,"c1",1.3)});
    rim("c1",d,warm);
    copy(s,"A knight","in the way.","It blocks the rook on h1.");
  }else if(i===3){
    const jump=play(11.78,check,t),a=phase(s,1.2,2.77);
    game({branch:"check",progress:jump,look:[-1.768,.739,2.635],radius:(phone?12.41:8.95)+p*.48,
      az:202-29*p,elev:32+24*p,offset:zone(.676,.53,.58),
      marks:[["d3",.61*jump,gold],["a1",.43*a,gold]],bass:bass(a,t-check)});
    tag("d3",phase(s,1.92,2.5),warm,-.555,0);
    copy(s,"29… Nd3+","One check.","The rook sees a1.");
  }else if(i===4){
    const stop=phase(t,16.35,block),show=phase(t,block,block+.46);
    game({choice:"check",branch:"block",progress:play(15.52,block,t),look:[2.04,.4,2.942],
      radius:(phone?8.57:6.22)+.41*p,az:201-42*p,elev:35+18*p,offset:zone(.677,.532,.586),
      bass:bass(1,t-block,stop>.77?"f1":"a1",1.35-.71*stop),marks:[["f1",.59*show,rust]]});
    tag("f1",show,red,0,-.552);
    copy(s,"30. Rf1","Blocked.","White has just one reply.",red);
  }else if(i===5){
    const hit=phase(t,20.1,20.89);
    game({choice:"block",branch:"mate",progress:play(19.09,take,t),
      look:[1.96-2.768*phase(s,.54,2.21),.56,3.191],az:156+33*p,elev:23+21*p,
      offset:zone(.666,.544,.557),radius:(phone?9.55:6.71)+p*(phone?8.5:5.3),
      marks:[["f1",.53*hit,gold],["a1",.45*hit,gold]],bass:bass(hit,t-take,"a1",1.51,"f1")});
    copy(s,"30… Rxf1#","Mate in two.");
  }else if(i===6)reset(s,p);
  else if(i===7){
    const v=phase(s,.11,1.19);
    game({look:[0,.036,1.34],radius:(phone?20.84:15.33)-p*.37,
      elev:75+10*p,az:176+4*p,offset:zone(.667,.541,.558),
      marks:[["c1",v*.61,gold]]});
    tag("a1",v,paper,0,.696);tag("c1",v,warm,0,.696);tag("h1",v,warm,0,.696);
    copy(s,"Black to","move.","Find mate in one.");
  }else if(i===8){
    const jump=play(29.31,leap,t),hang=phase(s,.22,1.4)*(1-phase(s,1.5,2.84));
    const q=phase(s,.435,2.86),a=phase(t,leap,32.39);
    game({action:0,progress:jump,look:[-1.61-.79*q,.64+.65*hang,3.2-1.39*q],
      radius:(phone?8.58:5.93)+1.4*p+.33*hang,
      elev:24-14*hang+17*p,az:116+86*p,roll:4*hang,offset:zone(.689,.552,.592),
      marks:[["b3",a*.77,green],["a1",a*.53,gold]],
      bass:bass(a,t-leap),treble:treble(a,t-leap)});
    tag("b3",a,high,-.63,0);
    copy(s,"29… Nb3#","Two checks.","The knight lands on b3.",high);
  }else if(i===9){
    const pulse=phase(s,.46,3.2);
    game({ply:1,look:[2.83-5.35*pulse,.417,3.47],elev:24+18*p,az:228-76*p,
      radius:(phone?8.19:6.38)+.62*p,offset:zone(.667,.526,.542),bass:bass(pulse,s-.65,"a1",1.33),
      marks:[["a1",.55*pulse,gold]],focus:{from:["h1",.63],to:["a1",.59],mix:pulse,aperture:21}});
    rim("a1",phase(s,3,3.82),warm);
    copy(s,"The rook","on h1.","Straight across the rank.");
  }else if(i===10){
    const h=phase(s,.51,2.27);
    game({ply:1,look:[-2.956,.65,2.413],elev:28+20*p,az:115+32*p,
      radius:(phone?8.97:7.2)-.13*p,offset:zone(.681,.49,.552),treble:treble(h,s-.55,1.19),
      marks:[["b3",.45,green],["a1",.53*h,green]]});
    tag("b3",phase(s,.46,.94),high,.61,0);
    copy(s,"The knight","on b3.","Over the pawns to a1.",high);
  }else if(i===11){
    defences(s,p);
  }else if(i===12){
    const lock=phase(s,1.64,2.66),court=phase(s,.39,1.31);
    game({ply:1,look:[-2.814,.32,2.498],elev:62+17*p,az:171+9*p,
      radius:(phone?10.26:7.62)+.29*p,offset:zone(.683,.537,.562),
      bass:bass(1,s,"a1",1.31),treble:treble(1,s,1.1),
      marks:[["b1",.61*lock,gold],["a2",.53*court,rust],["b2",.53*court,rust],["a1",.33,green]]});
    tag("b1",lock,warm,0,0);rim("a2",court,red);rim("b2",court,red);
    copy(s,"No square","left.","The rook covers b1.",high);
  }
  crossing(t);rails(i,t);
}
let last=-1;
window.paint=seconds=>{
  const t=Math.min(duration-.0001,Math.max(0,Number(seconds)||0));
  if(t===last)return;
  const i=cuts.findIndex((v,n)=>t>=v&&t<cuts[n+1]),s=t-cuts[i];
  g.save();shoot(i,t,s,clamp(s/(cuts[i+1]-cuts[i])));finish(t);g.restore();
  last=t;
};
window.still=(time,quality=.97)=>{
  window.paint(time);
  return canvas.toDataURL("image/jpeg",quality).split(",")[1];
};
// Check the actual canvas after the depth pass has resolved. On a cold GPU
// the first composite can be entirely transparent until its textures are live.
// Never mark the take ready while only the background gradient is present.
let primed=false;
for(let pass=0;pass<6&&!primed;pass++){
  last=-1;
  window.paint(0);
  const probe=g.getImageData(0,Math.floor(.179*H),W,Math.floor(.42*H)).data;
  let lit=0;
  for(let i=1;i<probe.length;i+=32)if(probe[i]>127)lit++;
  primed=lit>W*H/2400;
}
if(!primed)throw Error("The instrument failed to reach the opening frame");
window.paint(window.readFrameTime?.()??0);
window.__filmReady=true;
