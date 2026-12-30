import * as T from "three";
import {loadPiece, studioMaterials} from "./sculpture.js";

const output=document.querySelector("canvas");
const w=output.width,h=output.height;
const vertical=w<h;
const ctx=output.getContext("2d",{alpha:false});
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(w,h);
const pitch=27;
const camera=new T.PerspectiveCamera(pitch,w/h,.08,98);
const scene=new T.Scene();
const paper="#f5f6ef",ink="#0b0c0b",acid="#c3f952";
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const ease=x=>1-(1-clamp(x))**4;
const lerp=(a,b,p)=>a+(b-a)*p;
const tau=2*Math.PI;

const models=Object.fromEntries(await Promise.all(["knight","king","rook","bishop","queen","pawn"].map(async name=>[name,await loadPiece(name)])));
await Promise.all(["520 110px Tight","italic 114px Serif","500 20px Mono","470 40px Geist"].map(f=>document.fonts.load(f)));
await document.fonts.ready;
const grain=new Image();grain.src="/studio/grain.png";await grain.decode();
const pattern=ctx.createPattern(grain,"repeat");
const parts={};
for(const name of ["knight","king","rook"]){
  const model=models[name].clone();
  studioMaterials(model);
  const turn=new T.Group();
  turn.add(model);
  scene.add(turn);
  parts[name]=turn;
}

const board=new T.Group();
scene.add(board);
const light=new T.DirectionalLight(0xfffaea,2);
light.position.set(-4,7,-2);
const right=new T.DirectionalLight(0xe3edff,1.2);
right.position.set(4,5,4);
scene.add(light,right,new T.HemisphereLight(0xe8ece9,0x454945,1.48));
const box=new T.BoxGeometry(.997,.12,.997);
const lightTile=new T.MeshStandardMaterial({color:0xc5c7b4,roughness:.42});
const darkTile=new T.MeshStandardMaterial({color:0x636d5f,roughness:.55});
const lit=new T.MeshStandardMaterial({color:0xb0e34e,roughness:.47});
const tiles={};
const pos=sq=>new T.Vector3(sq.charCodeAt(0)-100.5,0,4.5-Number(sq[1]));
for(let i=0;i<64;i++){
  const sq=String.fromCharCode(97+i%8)+(1+Math.floor(i/8));
  const tile=new T.Mesh(box,(i%8+Math.floor(i/8))%2?lightTile:darkTile);
  tile.position.copy(pos(sq));tile.position.y=-.062;
  tiles[sq]={tile,mat:tile.material};board.add(tile);
}
const base=new T.Mesh(new T.BoxGeometry(8.23,.24,8.23),new T.MeshStandardMaterial({color:0x272a26,roughness:.32}));
base.position.y=-.17;board.add(base);
const rim=new T.Mesh(new T.BoxGeometry(8.18,.025,8.18),new T.MeshBasicMaterial({color:0x97c750}));
rim.position.y=-.27;board.add(rim);
const white=new T.MeshPhongMaterial({color:0xfffae7,shininess:61,specular:0x707060});
const black=new T.MeshPhongMaterial({color:0x1c1e1b,shininess:88,specular:0x505454});
const band=new T.MeshPhongMaterial({color:0x777b69,shininess:70});
const accent=new T.MeshBasicMaterial({color:0xb3dc49});
const shadowPlane=new T.PlaneGeometry(1.1,1.1);
const shadowMaterial=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:"varying vec2 point; void main(){point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:"varying vec2 point; void main(){gl_FragColor=vec4(.02,.025,.017,.65*(1.-smoothstep(.08,.5,length(point-.5))));}"
});
function man(piece,sq,isWhite=false){
  const group=new T.Group();
  const model=models[piece].clone();
  model.traverse(node=>{if(node instanceof T.Mesh){
    node.material=node.material.name==="Citron"?accent:node.material.name==="Palladium"?band:isWhite?white:black;
  }});
  const scale={king:.414,queen:.398,rook:.358,knight:.365,pawn:.272}[piece];
  model.scale.setScalar(scale);
  if(piece==="knight")model.rotation.y=-.14;
  const shadow=new T.Mesh(shadowPlane,shadowMaterial);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(.033,.003,.029);
  shadow.scale.setScalar(scale*2.8);
  group.add(shadow,model);
  group.position.copy(pos(sq));
  board.add(group);
  return {group,model,scale};
}
man("king","h8");man("rook","a8");man("pawn","g7");man("pawn","h7");
man("king","g1",true);man("pawn","g2",true);man("pawn","h2",true);
const queen=man("queen","b3",true),rook=man("rook","f8"),knight=man("knight","h6",true);

function shift(item,a,b,t,height){
  const p=smooth(t);
  item.group.position.lerpVectors(pos(a),pos(b),p);
  item.model.position.y=Math.sin(p*Math.PI)*height;
}
function position(t){
  shift(queen,"b3","g8",(t-4.84)/.73,.38);
  shift(rook,"f8","g8",(t-8.14)/.48,.19);
  const lost=smooth((t-8.28)/.29);
  queen.group.visible=lost<1;
  queen.group.scale.setScalar(Math.max(.001,1-lost));
  shift(knight,"h6","f7",(t-11.46)/.71,.98);
  for(const [sq,{tile,mat}] of Object.entries(tiles)){
    const selected=t<4.88?[]:t<8.18?["b3","g8"]:t<11.53?["f8","g8"]:["h6","f7"];
    tile.material=selected.includes(sq)?lit:mat;
  }
}
function frame(cam,target,off=0,vertical=0){
  camera.position.set(...cam);
  camera.lookAt(...target);
  camera.setViewOffset(w,h,-off,-vertical,w,h);
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0);
}
function background(t,light=false){
  const radial=ctx.createRadialGradient(w*.68,h*.44,0,w*.68,h*.47,w*.78);
  radial.addColorStop(0,light?"#fcfcf8":"#262a26");
  radial.addColorStop(.54,light?"#eeefe8":"#101210");
  radial.addColorStop(1,light?"#e0e3d8":"#080908");
  ctx.fillStyle=radial;ctx.fillRect(0,0,w,h);
  // Broad studio reflections replace the previous particle field.
  const reflection=ctx.createLinearGradient(w*.4,0,w*.78,0);
  reflection.addColorStop(0,"#ffffff00");reflection.addColorStop(.5,light?"#ffffff28":"#d5e5bc06");reflection.addColorStop(1,"#ffffff00");
  ctx.fillStyle=reflection;ctx.fillRect(0,0,w,h);
}
function text(words,x,y,size,font="Tight",color=paper,space=-.047,weight=530,align="left"){
  ctx.save();
  ctx.textAlign=align;
  ctx.font=(font==="Serif"?"italic 400":weight)+" "+size+"px "+font;
  ctx.letterSpacing=(space*size)+"px";
  ctx.fillStyle=color;
  ctx.fillText(words,x,y);ctx.restore();
}
function small(words,x,y,color="#c9cbc4"){
  text(words,x,y,17,"Mono",color,.088,500);
}
function mark(x,y,size){
  ctx.save();ctx.fillStyle=acid;ctx.translate(x,y);ctx.scale(size/36,size/36);
  ctx.fill(new Path2D("M1 2h8v6h5V2h8v6h5V2h8v10l-6.5 5H7.5L1 12zM8 19h20l2.5 9h-25zM2 30h32v4H2z"));ctx.restore();
}
function wordmark(x,y,size){
  mark(x,y-size*.83,size*.94);
  text("Rookaxis",x+size*1.12,y,size,"Tight",paper,-.048,625);
}
function trails(t,front,center=1110){
  if(front)return;
  const horizon=h*.69;
  ctx.save();ctx.strokeStyle="#c7d6ba18";ctx.lineWidth=1;
  for(let i=-8;i<=8;i++){
    ctx.beginPath();ctx.moveTo(center+i*31,horizon);ctx.lineTo(center+i*230,h);ctx.stroke();
  }
  for(let i=1;i<=7;i++){
    const y=horizon+(h-horizon)*(i/7)**2;
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
  }
  ctx.restore();
}
function headline(line,italic,x,y,elapsed,size=128,light=false){
  const a=ease(elapsed/.82), b=ease((elapsed-.13)/.86);
  ctx.globalAlpha=a;
  text(line,x,y+(1-a)*60,size,"Tight",light?ink:paper);
  ctx.globalAlpha=b;
  text(italic,x+3,y+size*1.02+(1-b)*65,size*1.15,"Serif",light?ink:acid,-.032);
  ctx.globalAlpha=1;
}
function portrait(name,rotation,tilt,distance,focusY,offsetX,offsetY=0,elevation=0){
  const group=parts[name];group.visible=true;
  const heights={knight:3.18,rook:2.61,king:3.47};
  group.children[0].position.y=-heights[name]/2;
  group.rotation.set(0,rotation,tilt,"ZXY");
  frame([0,elevation,distance],[0,focusY,0],offsetX,offsetY);
}
function top(chapter,light=false){
  const color=light?"#454a40":"#c6cbc2";
  ctx.fillStyle=light?ink:acid;
  if(vertical){
    ctx.fillRect(36,36,7,7);text("ROOKAXIS / "+chapter,56,44,11,"Mono",color,.065,500);
    ctx.fillStyle=light?"#00000028":"#ffffff28";ctx.fillRect(36,66,w-72,1);return;
  }
  ctx.fillRect(91,76,10,10);
  small("ROOKAXIS    /    "+chapter,119,87,color);
  ctx.fillStyle=light?"#00000028":"#ffffff28";ctx.fillRect(92,114,1416,1);
}
function mask(){
  const g=ctx.createLinearGradient(210,0,1000,0);g.addColorStop(0,"#090a09");g.addColorStop(.34,"#090a09ec");g.addColorStop(1,"#090a0900");ctx.fillStyle=g;ctx.fillRect(0,0,1000,900);
}
function card(t){
  background(1.8);
  trails(1,false,1140);
  portrait("knight",.32,-.21,8.85,0,361,15,.24);
  trails(1,true,1140);
  wordmark(104,192,61);
  text("See the",95,437,142);
  text("next",96,581,142);
  text("move.",382,581,165,"Serif",acid,-.033);
  small("CHESS ANALYSIS EXTENSION",105,704);
}
function shot(t){
  board.visible=false;
  Object.values(parts).forEach(part=>part.visible=false);
  if(t===-2){
    background(0);board.visible=true;position(4.3);
    if(vertical)frame([1,19.5,16],[0,0,-.2],0,15);
    else frame([2.5,10.8,11.7],[0,.2,-.3],25,10);
    return;
  }
  if(t<0){card(t);return;}
  if(vertical){portraitShot(t);return;}
  background(t,t>=14&&t<18.3);
  if(t<3){
    const p=t/3;
    trails(t,false);
    portrait("knight",-.95+1.29*ease(p),-.1-.18*p,3.05+3.85*ease(p*.84),.69-.61*p,404,-2,.36);
    trails(t,true);
    mask();
    top("THE STUDY");
    headline("One","position.",92,409,t-.18,146);
    small("WHITE TO MOVE    /    MATE IN TWO",98,732);
  }else if(t<7){
    board.visible=true;position(t);
    const p=(t-3)/4;
    frame([2.1-2.4*p,15.8-1.85*p,11.5-.9*p],[0,0,-.25-p*.4],331,3);
    mask();top("01   THE SACRIFICE");
    const q=ease((t-4.98)/.62);
    headline("Give up","the queen.",90,396,t-3.02,116);
    ctx.globalAlpha=q;text("1. Qg8+",97,708+(1-q)*27,49,"Geist",paper,-.02,480);ctx.globalAlpha=1;
  }else if(t<10.4){
    const p=(t-7)/3.4;
    board.visible=true;position(t);
    frame([3.5-1.5*p,4.3+.65*p,4.77-.61*p],[2.46,.37,-2.96],345,61);
    mask();top("02   THE ONLY REPLY");
    headline("Take away","an exit.",90,407,t-7,113);
    const q=ease((t-8.14)/.58);
    ctx.globalAlpha=q;text("1…  Rxg8",97,708+(1-q)*27,49,"Geist",paper,-.02,480);ctx.globalAlpha=1;
  }else if(t<14){
    const p=(t-10.4)/3.6;
    board.visible=true;position(t);
    frame([-1.4+2.6*p,6.25+2*p,4.96+.65*p],[2.28,.36,-2.46],361,48);
    mask();top("03   SMOTHERED MATE");
    headline("Let the","knight in.",90,409,t-10.4,115);
    const q=ease((t-11.82)/.46);
    ctx.globalAlpha=q;text("2. Nf7#",97,708+(1-q)*27,53,"Geist",acid,-.02,500);ctx.globalAlpha=1;
  }else if(t<18.3){
    const p=(t-14)/4.3;
    portrait("king",-.74+2.14*p,.24-.3*p,7.93+2.4*p,.1,392,71,.44);
    top("CHESS ANALYSIS EXTENSION",true);
    headline("Review","your games.",91,366,t-14,127,true);
    const q=ease((t-14.52)/.66),s=ease((t-15.88)/.58);
    ctx.globalAlpha=q;text("Compare engine lines.",102,639+18*(1-q),39,"Geist",ink,-.025,445);
    ctx.globalAlpha=s;text("Practise 26 openings.",102,696+18*(1-s),39,"Geist",ink,-.025,445);ctx.globalAlpha=1;
  }else{
    const p=ease((t-18.3)/1.32);
    trails(t,false,772);
    trails(t,true,772);
    ctx.fillStyle="#0a0b0aa0";ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=p;
    wordmark(326,475+(1-p)*54,185);
    ctx.globalAlpha=ease((t-18.7)/1.14);
    text("CHROME     /     EDGE     /     BRAVE",800,597,21,"Mono",acid,.12,500,"center");
    ctx.globalAlpha=1;
  }
}
// A separate 4:5 composition: titles above the action, camera framing and
// typography sized for a handheld screen. No crop of the landscape master.
function portraitShot(t){
  background(t,t>=14&&t<18.3);
  if(t<3){
    const p=ease(t/3);
    trails(t,false,w/2);
    portrait("knight",-.52+.84*p,0,9.9+.8*p,0,0,133,.35);
    top("THE STUDY");
    headline("One","position.",35,159,t-.14,72);
    text("WHITE TO MOVE / MATE IN TWO",38,294,12,"Mono","#b6c2ac",.06,500);
  }else if(t<7){
    const p=(t-3)/4;
    board.visible=true;position(t);
    frame([1.6-p,23.5-p,18.5-p],[0,0,-.25],0,137);
    top("01 THE SACRIFICE");
    headline("Give up","the queen.",35,151,t-3.02,67);
    ctx.globalAlpha=ease((t-4.98)/.62);text("1. Qg8+",38,310,31,"Geist",paper,-.02,480);ctx.globalAlpha=1;
  }else if(t<10.4){
    const p=(t-7)/3.4;
    board.visible=true;position(t);
    frame([4.2-p,7.9,8.3-p*.6],[2.1,.27,-2.6],0,155);
    top("02 THE ONLY REPLY");
    headline("Take away","an exit.",35,151,t-7,67);
    ctx.globalAlpha=ease((t-8.14)/.58);text("1… Rxg8",38,310,31,"Geist",paper,-.02,480);ctx.globalAlpha=1;
  }else if(t<14){
    const p=(t-10.4)/3.6;
    board.visible=true;position(t);
    frame([-.4+1.6*p,10.1+p,9.4],[2.1,.3,-2.4],0,155);
    top("03 SMOTHERED MATE");
    headline("Let the","knight in.",35,151,t-10.4,67);
    ctx.globalAlpha=ease((t-11.82)/.46);text("2. Nf7#",38,310,33,"Geist",acid,-.02,500);ctx.globalAlpha=1;
  }else if(t<18.3){
    const p=(t-14)/4.3;
    portrait("king",-.54+1.1*p,.05,12.6,0,15,133,.5);
    top("REVIEW YOUR GAMES",true);
    headline("Review","your games.",35,150,t-14,67,true);
    const q=ease((t-14.52)/.66),s=ease((t-15.88)/.58);
    ctx.globalAlpha=q;text("Compare engine lines.",39,294,23,"Geist",ink,-.025,445);
    ctx.globalAlpha=s;text("Practise 26 openings.",39,333,23,"Geist",ink,-.025,445);ctx.globalAlpha=1;
  }else{
    const p=ease((t-18.3)/1.32);
    trails(t,false,w/2);
    ctx.globalAlpha=p;wordmark(93,460+(1-p)*30,98);
    ctx.globalAlpha=ease((t-18.7)/1.14);
    text("CHROME / EDGE / BRAVE",w/2,544,14,"Mono",acid,.09,500,"center");
    ctx.globalAlpha=1;
  }
}
window.still=t=>{
  ctx.clearRect(0,0,w,h);
  shot(t);
  ctx.fillStyle=pattern;ctx.globalAlpha=.032;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  if(t>=0){
    const fade=Math.max(1-smooth(t/.46),smooth((t-21.36)/.64));
    ctx.fillStyle="#090a09";ctx.globalAlpha=fade;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
    return output.toDataURL("image/jpeg",.975);
  }
  if(t===-2)return output.toDataURL("image/png");
  const poster=document.createElement("canvas");
  poster.width=1600;poster.height=840;poster.getContext("2d").drawImage(output,0,-30);
  return poster.toDataURL("image/png");
};
