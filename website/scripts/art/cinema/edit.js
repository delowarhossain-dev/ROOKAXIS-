import info from "./score.js";
import { createStage, clamp, phase, mix } from "./stage.js";
import { art, acid, ivory, ink } from "./graphics.js";

const canvas=document.querySelector("#picture");
const {phone,slug,duration,schedule}=info;
const {cuts,contacts}=schedule;
const short=slug==="fourth";
const captures=["clocks","graph","report","retry","answer","tactics","variants","notes","club","mind","bangla","model","real-board"];
const [stage,design]=await Promise.all([createStage(canvas.width,canvas.height),art(canvas,phone,short?[]:captures)]);
const {W,H,u,m,g,rect,paper,shade,type,label,reveal,line,frame,headline,note,photo,finish,track}=design;
const rad=Math.PI;
const render=img=>g.drawImage(img,0,0,W,H);
const pad=n=>String(n).padStart(2,"0");
const aim=(x,y)=>phone?[.5,y??.575]:[x??.7,.53];
const game=opts=>render(stage.game(opts));

function silhouette(kind,white,progress,{zoom=1,x=.73,turn=-.6,tilt=0,look,offset,high=4}={}) {
  const focus=look||[0,1.62,0];
  render(stage.sculpture(kind,white?"w":"b",{
    turn:turn+progress*1.25,tilt:tilt+.032*Math.cos(progress*rad),
    offset:offset||aim(x,.628),radius:(phone?8.65:6.37)*zoom,
    elev:high+progress*6,look:focus
  }));
}
function veil(black=true,bottom=false) {
  const rgb=black?"8,10,8":"239,239,229";
  if(phone) {
    shade(0,H*.47,true,rgb,.98);
    if(bottom)shade(H,H*.72,true,rgb,.96);
  } else shade(0,W*.61,false,rgb,.99);
}
function notation(first,count,t,prefix="",y=.76) {
  const size=phone?.057*H:.074*H,top=y*H;
  const arr=info.moves.slice(first,first+count);
  let x=m;
  for (const [i,move] of arr.entries()) {
    const at=contacts[first+i],alpha=phase(t,at-.63,at-.11);
    const text=(i===0?prefix:"")+move.san;
    reveal(text,x,top,size,alpha,{color:t>=at?acid:ivory,weight:540,max:W*(phone?.385:.197)});
    x+=phone?.404*W:.21*W;
  }
}
function moveBoard(t,first,last,pose) {
  const i=contacts.findIndex((ct,n)=>n>=first&&n<=last&&t<ct+.1);
  const j=i<0?last:i,at=contacts[j],move=info.moves[j];
  const length=j===9?1.49:j===10?1.18:j===12?1.24:.78;
  const a=clamp((t-at+length)/(length+.095));
  const lights=[[move.from,.49*(1-.66*a)],[move.to,phase(a,.12,.86)*.71]];
  if (j===12)lights.push(["e7",phase(a,.75,1)*.68,0xf18b5d]);
  game({...pose,action:j,progress:a,marks:lights});
}
function indexClock(local) {
  const w=phone?.72*W:.34*W,h=w*250/744;
  photo("clocks",m,H*(phone?.69:.68)+H*(1-phase(local,.36,.9))*.12,w,h,{alpha:phase(local,.36,.88)});
}
function swipe(t,at,reverse=false) {
  if (t<at-.2||t>at+.23)return;
  const a=phase(t,at-.2,at),b=phase(t,at,at+.23);
  g.save();
  if(reverse){g.translate(W,0);g.scale(-1,1);}
  rect(W*b,0,W*(a-b),H,acid);
  if(t<at)rect(W*a,0,W*.009,H,ink);
  g.restore();
}
function macro(local,p) {
  paper(false,.78,.27);
  silhouette(short?"p":"q",true,p,{
    zoom:mix(.37,phone?.73:.77,phase(p,.05,.78)),
    turn:-1.22,tilt:-.1,high:short?6:13,x:.726,
    offset:phone?[.58,.665]:[.728,short?.5:.549],
    look:short?[0,mix(2.32,1.91,p),0]:[0,mix(2.77,2.07,p),0]
  });
  veil(true);
  headline(local,short?"The fourth":"The price",short?"choice.":"of a queen.",{size:H*(phone?.11:.143),max:W*(phone?.91:.47)});
  if(!phone) note(local,short?"White to move. Mate in one.":"Seven moves. One trap.",{y:.81*H});
  if(phone) {
    shade(H,H*.83,true,"7,9,7");
    label(short?"F7    /    WHITE TO MOVE":"WHITE TO MOVE    /    7 MOVES",m,.907*H,{color:ivory});
  }
}
function playShot(t,i,s,p) {
  paper();
  const n=i-1;
  const lenses=[
    {look:[.1,.1,0],radius:phone?17.6:16.9,elev:61+13*p,az:-6+8*p,offset:aim(.711,.564)},
    {look:[.36,.21,-.18],radius:phone?15.2:12.6,elev:52+10*p,az:11-14*p,offset:aim(.697,.542)},
    {look:[.48,.26,.32],radius:phone?14:11.7,elev:68-10*p,az:-11+9*p,offset:aim(.686,.56)},
    {look:[1,.19,-.42],radius:phone?15.6:11.75,elev:54+18*p,az:-8+8*p,offset:aim(.687,.551)}
  ];
  moveBoard(t,2*n,2*n+1,lenses[n]);
  veil(true,true);
  const words=[["Start the","clock."],["Develop a","knight."],["A bishop","pins it."],["One quiet","reply."]][n];
  if(i===1){
    headline(s,...words,{size:H*(phone?.09:.114),y:H*(phone?.204:.294)});
    if (phone) {
      const w=W*.67;
      photo("clocks",m,H*.693,w,w*250/744,{alpha:phase(s,.15,.55)});
    } else indexClock(s);
    notation(0,2,t,"1. ",phone?.919:.599);
  }else{
    headline(s,...words,{y:H*(phone?.212:.408)});
    notation(2*n,2,t,(n+1)+". ",phone?.899:.762);
  }
}
function sacrifice(t,i,s,p) {
  paper();
  if(i===5){
    const pull=phase(t,17.76,19.49);
    moveBoard(t,8,8,{look:[.92,.27,mix(.19,1.97,pull)],radius:mix(phone?14.2:11.68,phone?12.4:9.85,p),elev:64-7*p,az:8-10*p,offset:aim(.691,.541)});
    if (t>18.21)track(stage,"g4","d1",phase(t,18.21,19.3));
    veil(true,true);
    headline(s,"Leave the","queen.");
    notation(8,1,t,"5. ",phone?.90:.775);
  }else if(i===6){
    const q=phase(s,.49,3.6);
    moveBoard(t,9,9,{look:[mix(.78,-.35,q),.49,mix(2,3.25,q)],radius:mix(phone?11:8.7,phone?7.9:6.23,q),elev:56-26*q,az:14-28*p,offset:aim(.674,.57)});
    veil(true,true);
    headline(s,"Black takes","the bait.");
    notation(9,1,t,"5… ",phone?.895:.779);
  }else if(i===7){
    paper(true);
    const size=H*(phone?.26:.34);
    const x=W/2,y=H*(phone?.516:.606);
    reveal("Mate in",x,y-size*.654,size*.38,phase(s,0,.45),{align:"center",max:.83*W,color:ink});
    reveal("two?",x,y+size*.296,size,phase(s,.09,.58),{align:"center",font:"serif",max:.89*W,color:ink});
    label("WHITE TO MOVE",x,H*.826,{align:"center",color:ink,alpha:phase(s,.4,.88)});
  }else{
    const n=i-8;
    const lenses=[
      {look:[.02,.32,-1.26],radius:mix(phone?13.65:11.8,phone?11.6:9.8,p),elev:68-14*p,az:-11+10*p,offset:aim(.677,.555)},
      {look:[.66,.46,-2.78],radius:phone?8.6:6.31,elev:32+18*p,az:15-19*p,offset:aim(.69,.555)},
      {look:[-.32,.32,phone?-1.33:-.87],radius:mix(phone?14:11,phone?11.6:9.83,p),elev:55+16*p,az:8-11*p,offset:aim(.676,.605)}
    ];
    moveBoard(t,n+10,n+10,lenses[n]);
    if(i===10&&s>2.62)track(stage,"d5","e7",phase(s,2.62,3.36),{elbow:true});
    veil(true,true);
    headline(s,...[["First,","check."],["One legal","reply."],["The other","knight."]][n]);
    notation(10+n,1,t,["6. ","6… ","7. "][n],phone?.904:.769);
  }
}
// The plot is an unaltered Stockfish review of the same thirteen plies.
// Reveal the original SVG capture along the move axis, in sync with the score.
function scorePlot(s) {
  paper(true,.52,.54);
  const a=phase(s,.16,1.9),width=W-2*m,h=width*158/770;
  const y=H*(phone?.565:.451);
  const ply=Math.floor(a*(info.moves.length+.01));
  const move=info.moves[ply-1];
  reveal("Read the swing.",m,H*(phone?.31:.329),H*.156,phase(s,0,.38),{max:W*(phone?.86:.61),color:ink});
  if(move) {
    const san=move.number+(move.color==="w"?". ":"… ")+move.san;
    type(san,phone?m:W-m,H*(phone?.476:.329),H*.11,{align:phone?"left":"right",max:W*.369,font:"serif",color:ink});
  }
  const edge=m+width*a;
  g.save();
  g.beginPath();g.rect(m,y,width*a,h);g.clip();
  photo("graph",m,y,width,h,{shadow:false,border:false});
  g.restore();
  line(m,y+h,W-m,y+h,ink,1.7*u,.64);
  line(edge,y-H*.021,edge,y+h+H*.021,ink,2.7*u);
  label("STOCKFISH 19    /    GAME REVIEW",m,H*.868,{color:ink,max:W*.67});
  label(pad(ply)+" / 13",W-m,H*.868,{align:"right",color:ink});
}
// An interrupted file rejoins the rook as the live game is restored.
// Public static previews are explicitly excluded from the server sequence.
function reconnect(s,p) {
  paper(false,.69,.4);
  const settle=phase(s,.55,2.16);
  const rank=H*(phone?.655:.535);
  const pivot=W*(phone?.5:.726);
  const w=(phone?.38:.192)*W;
  for(let j=0;j<9;j++) {
    const f=j/8,d=(1-settle)*Math.sin(2*rad*f)*H*.066;
    const x=pivot+(f-.5)*2*w;
    line(x,rank+d,x,rank+d-H*(j%2?.03:.059),acid,3*u,.52);
  }
  silhouette("r",false,.12+.51*p,{turn:-.95,tilt:.14*(1-settle),zoom:phone?.992:1.139,offset:[phone?.589:.735,phone?.633:.52],look:[0,1.37,0]});
  veil(true,true);
  headline(s,"Reconnect.","Play on.",{max:W*(phone?.873:.433),y:H*(phone?.218:.398)});
  note(s,"Online games require a server.",{y:H*(phone?.886:.791)});
  if(!phone)label("ACCOUNT    /    GAME SYNC",m,H*.176,{alpha:phase(s,.16,.67),color:acid});
}
function desk(i,s,p) {
  if(i===11&&s<2.25)return scorePlot(s);
  if(i===17)return reconnect(s,p);
  const [name,a,b,caption,start,end,day]=({
    11:["report","What went","wrong?","Stockfish 19  /  Move grades",.405,.927,true],
    12:["retry","Replay the","mistake.","Save positions from your review.",0,.03,false],
    13:["tactics","Find the","tactic.","Daily puzzles",0,.18,true],
    14:["variants","Change","the rules.","Eight local variants",.352,.516,false],
    15:["notes","Keep your","branches.","Study notebooks",.371,.663,false],
    16:["club","Run a","club night.","Swiss or round robin on this device.",0,.997,true],
    18:["mind","Ask about","the move.","ChessMind  /  Study server",.006,.038,false],
    19:["bangla","Read it in","Bangla.","ChessMind  /  Study server",.038,.43,false],
    20:["model","Inside the","lab.","Experimental move model",0,.229,true],
    21:["real-board","Back to","the board.","Try the position in your browser.",0,0,false]
  })[i];
  if(i===11) {s-=2.25;p=s/3.5;}
  const reverse=i===14||i===16;
  const wide=name==="real-board",model=name==="model",pages=i===18||i===19;
  paper(day,reverse?.287:phone?.5:.72,.45);
  const at=phase(s,0,.58),turn=phase(s,1.82,2.26);
  const w=phone?(wide?.737:model?.705:.736)*W:(wide?.459:model?.343:pages?.436:.391)*W;
  const h=phone?(wide?.537:model?.513:.49)*H:(wide?.732:model?.756:.718)*H;
  const x=phone?(W-w)*.5:(reverse?.273:.711)*W-w*.5;
  const y=phone?.355*H:model?.148*H:.162*H;
  const shift=98*u*(1-at),tilt=(1-at)*.038+(p-.5)*.014;
  const top=phase(p,.17,.885);
  const place=(image,scroll,dx=0,alpha=1)=>{
    photo(image,x+dx,y+shift,w,h,{angle:tilt,scroll,alpha,zoom:wide?1.001:1.005+.009*p});
  };
  if(name==="retry") {
    // Replace the prompt with the revealed move under a single travelling line.
    const seam=x+w*(1-turn);
    for(const solved of [false,true]){
      if(solved?turn===0:turn===1) continue;
      g.save();g.beginPath();
      g.rect(solved?seam:x-.31*w,y-h*.31,w*((solved?turn:1-turn)+.31),h*1.62);
      g.clip();place(solved?"answer":"retry",0,solved?57*(1-turn)*u:-34*turn*u);
      g.restore();
    }
    if(turn>0&&turn<1)line(seam,y,seam,y+h,acid,3*u);
  }else if(model) {
    // Isolate the experiment card, including the experimental status line.
    photo(name,x,y+shift,w,h,{angle:tilt,scroll:mix(start,end,top),focus:1,zoom:Math.max(1,w*1822/(h*1250))});
  }else if(pages){
    // A registered cut keeps the same position under both translations.
    const split=i===19?phase(s,0,.65):0;
    const roll=i===18?shift:0;
    const slant=i===18?tilt:.007;
    if(split<1) photo("mind",x,y+roll,w,h,{angle:slant,scroll:i===18?mix(start,end,top):.038});
    if(split>0) {
      g.save();
      g.beginPath();g.rect(x-w*.1,y-h*.09,w*1.2,h*1.18*split);g.clip();
      photo("bangla",x,y,w,h,{angle:slant,scroll:mix(start,end,top)});
      g.restore();
      if(split<1)line(x,y+split*h,x+w,y+split*h,acid,3*u);
    }
  }else if(name==="variants") {
    // Reveal the actual variant picker in staggered vertical strips.
    for(let j=0;j<3;j++){
      const offset=phase(s,.1*j,.509+.1*j);
      g.save();g.beginPath();g.rect(x+w*j/3-.6,y-2,w/3+1.2,h+4);g.clip();
      photo(name,x,y+h*.71*(1-offset),w,h,{scroll:mix(start,end,top),alpha:offset,shadow:false});
      g.restore();
    }
  }else if(wide){
    const ratio=mix(.77,1,phase(s,0,1.17));
    photo(name,x+w*(1-ratio)/2,y+h*(1-ratio)/2,w*ratio,h*ratio,{angle:(1-at)*-.075});
  }else {
    place(name,mix(start,end,top));
  }
  if(!phone) {
    const left=reverse?.537*W:m;
    headline(s,a,b,{x:left,day,y:H*.393,max:W*.389,size:H*.117});
    note(s,caption,{day,x:left,y:H*.761,size:34*u,max:W*.392});
    if(i===11&&s>1.73) {
      line(m,H*.83,m+phase(s,1.73,2.27)*W*.344,H*.83,ink,1.3*u,.32);
      label("7. Nd5#    /    1–0",m,H*.887,{color:ink,alpha:phase(s,1.89,2.47)});
    }
  }else{
    headline(s,a,b,{day,y:H*.199,size:H*.081});
    note(s,caption,{day,y:H*.909,align:"center",x:W/2,max:.882*W,size:31*u});
  }
}
function mainFilm(t,i,s,p) {
  const day=[7,11,13,16,20].includes(i);
  if(i===0)macro(s,p);
  else if(i<=4)playShot(t,i,s,p);
  else if(i<=10)sacrifice(t,i,s,p);
  else if(i<=21)desk(i,s,p);
  else {
    paper(false,.695,.3);
    silhouette("n",false,.3+p*.43,{turn:-.62,zoom:phone?.82:.92,high:1,offset:aim(.727,.701)});
    veil(true,true);
    headline(s,"Your","move.",{size:H*(phone?.104:.156),y:H*(phone?.232:.443)});
    note(s,"Play the finish in Film studies.",{y:H*(phone?.9:.806)});
  }
  const [part,tag]=i===0?["01","THE TRAP"]:i<=4?["01","THE OPENING"]:i<7?["02","THE OFFER"]:i<=10?["03","THE FINISH"]:i<=12?["04","ANALYSIS"]:i<=16?["05","PLAYGROUND"]:i===17?["06","ONLINE PLAY"]:i<=20?["07","CHESSMIND"]:["08","FILM STUDIES"];
  frame(t,duration,part,tag,day);
  for(const at of schedule.paper)swipe(t,at,at===49.9||at===72.15);
}
function promotion(t,i,s,p){
  const index=i===6?3:i-2;
  const kind=["q","r","b","n"][index];
  const mate=kind==="n";
  const at=contacts[index],start=at-1.02;
  const a=phase(t,start,at);
  paper(false,.68,.38);
  const lens={look:[2.03,.29,-2.85],radius:phone?9.8-.67*p:7.26-.82*p,elev:47+14*p,az:mix(-13,5,p),offset:aim(.675,.568)};
  if(t<at){
    // The pawn reaches f8 at the match cut. There is no illegal stable
    // intermediate position with an unpromoted pawn on the eighth rank.
    game({...lens,action:0,progress:a,marks:[["f8",.72],["f7",.18]]});
  }else{
    game({...lens,choice:kind,marks:[["f8",.68],["h7",mate?.64:.38,mate?0xf38955:0xd2b375]]});
  }
  if(mate&&t>at+.29)track(stage,"f8","h7",phase(t,at+.29,at+.96),{elbow:true});
  veil(true,true);
  const glyph=info.choices[kind].san;
  const big=phone?H*.114:H*.146;
  reveal(glyph,m,H*(phone?.254:.459),big,phase(s,0,.42),{max:W*(phone?.84:.44),weight:541});
  reveal(mate?"Checkmate.":"Stalemate.",m,H*(phone?.907:.641),big*.87,phase(t,at,at+.49),{font:"serif",color:mate?acid:ivory,max:W*(phone?.87:.446)});
  if(!phone) label(mate?"1 – 0":"½ – ½",m,H*.814,{color:acid,alpha:phase(t,at+.18,at+.64)});
  const flash=1-clamp(Math.abs(t-at)/.135);
  if(flash>0){g.save();g.globalAlpha=flash*.34;rect(0,0,W,H,ivory);g.restore();}
}
function fourthFilm(t,i,s,p) {
  const day=i===1||i===5||i===7;
  if(i===0)macro(s,p);
  else if(i===1){
    paper(true);
    reveal("f8 = ?",W/2,H*.465,H*.268,phase(s,0,.46),{align:"center",max:W*.835,color:ink});
    const names=["Q","R","B","N"];
    names.forEach((v,index)=>{
      const x=W*(.5+(index-1.5)*(phone?.196:.139));
      const a=phase(s,.29+.093*index,.76+.093*index);
      reveal(v,x,H*.69,H*.135,a,{font:"serif",align:"center",color:ink});
    });
    label("ONE PAWN     /     FOUR CHOICES",W*.5,H*.834,{align:"center",color:ink});
  }else if(i===5){
    paper(true);
    reveal("Three draws.",W*.5,H*.49,H*.178,phase(s,0,.39),{align:"center",color:ink,max:W*.88});
    reveal("One move left.",W*.5,H*.666,H*.141,phase(s,.18,.68),{align:"center",font:"serif",color:ink,max:W*.81});
  }else if(i===7){
    paper(true);
    const lens={look:[2.1,.2,-2.7],radius:phone?9.87:7.58,elev:76+9*p,az:-3+3*p,offset:aim(.681,.627)};
    game({...lens,choice:"n",marks:[["f8",.68],["h7",.6,0xf4995d]]});
    track(stage,"f8","h7",phase(s,.16,.99),{elbow:true});
    veil(false,true);
    headline(s,"Only a","knight",{day:true,y:H*(phone?.197:.455)});
    note(s,"can give check from f8.",{day:true});
  }else if(i===8){
    paper();
    silhouette("n",true,.33+.34*p,{turn:-.81,zoom:phone?.9:.996,offset:aim(.695,.693)});
    veil(true,true);
    headline(s,"Try all","four.");
    note(s,"Play the position in Film studies.",{max:W*(phone?.88:.42)});
  }else promotion(t,i,s,p);
  const number=i<2?"00":i===5?"03":i>5?"04":pad(i-1);
  frame(t,duration,number,["UNDERPROMOTION","WHITE TO MOVE","QUEEN","ROOK","BISHOP","THE CHOICE","KNIGHT","THE CHECK","FILM STUDIES"][i],day);
  for(const at of schedule.paper)swipe(t,at,at===16.55);
}
let last=-1;
window.paint = function(seconds){
  const t=Math.max(0,Math.min(Number(seconds)||0,duration-.001));
  if (t===last) return;
  const i=cuts.findIndex((c,n)=>t>=c&&t<cuts[n+1]);
  const s=t-cuts[i],p=clamp(s/(cuts[i+1]-cuts[i]));
  g.save();
  if(short) fourthFilm(t,i,s,p);
  else mainFilm(t,i,s,p);
  finish(t);
  g.restore();
  last=t;
};
window.still=(time,quality=.97)=>{
  window.paint(time);
  return canvas.toDataURL("image/jpeg",quality).split(",")[1];
};
window.paint(window.readFrameTime?.() ?? 0);
window.__filmReady=true;
