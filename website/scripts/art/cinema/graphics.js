import { clamp, phase, mix } from "./stage.js";
export const acid="#c3f952", ivory="#f4f2e8", ink="#0c0e0c";
const letters={display:"Tight",body:"Geist",mono:"Mono",serif:"Serif"};
export async function art(canvas,phone,images) {
  const W=canvas.width,H=canvas.height;
  const g=canvas.getContext("2d",{alpha:false});
  g.imageSmoothingQuality="high";
  const unit=H/1080;
  const margin=phone?.066*W:.054*W;
  const load=async src=>{const pic=new Image();pic.src=src;await pic.decode();return pic;};
  const grain=await load("./studio/grain.png");
  const pattern=g.createPattern(grain,"repeat");
  const photos={};
  await Promise.all([
    ...["600 90px Tight","460 24px Geist","italic 80px Serif","500 22px Mono"].map(font=>document.fonts.load(font)),
    ...images.map(async name=>{ photos[name]=await load("./captures/"+name+".png"); })
  ]);
  function rect(x,y,w,h,fill){
    g.fillStyle=fill;g.fillRect(x,y,w,h);
  }
  function paper(day=false,x=.62,y=.46) {
    const grad=g.createRadialGradient(W*x,H*y,0,W*x,H*y,Math.max(W,H)*.76);
    grad.addColorStop(0,day?"#fcfbef":"#30342e");
    grad.addColorStop(.53,day?"#eeeee4":"#121412");
    grad.addColorStop(1,day?"#d5d6cb":"#050605");
    rect(0,0,W,H,grad);
  }
  function shade(start,end,vertical=false,color="9,11,9",amount=1) {
    const fill=g.createLinearGradient(...(vertical?[0,start,0,end]:[start,0,end,0]));
    fill.addColorStop(0,"rgba("+color+","+amount+")");
    fill.addColorStop(.5,"rgba("+color+","+.82*amount+")");
    fill.addColorStop(1,"rgba("+color+",0)");
    rect(0,0,W,H,fill);
  }
  function type(str,x,y,size,{font="display",color=ivory,weight=553,align="left",max=W,space,alpha=1,stroke=false}={}){
    if(alpha<=0)return;
    g.save();
    g.globalAlpha*=clamp(alpha);
    const serif=font==="serif",mono=font==="mono";
    const track = space??(mono?.062:serif?-.026:font==="body"?-.033:-.063);
    function set(v) {
      g.font=(serif?"italic 400":mono?"500":weight)+" "+v+"px "+letters[font];
      g.letterSpacing=v*track+"px";
    }
    set(size);
    const width=g.measureText(str).width;
    if(width>max)set(size*max/width);
    g.textAlign=align;
    g.textBaseline="alphabetic";
    if(stroke){g.lineWidth=unit*1.6;g.strokeStyle=color;g.strokeText(str,x,y);}
    else {g.fillStyle=color;g.fillText(str,x,y);}
    g.restore();
  }
  function reveal(str,x,y,size,a,opts={}){
    if(a<=0)return;
    g.save();
    g.beginPath();g.rect(0,y-size*1.16,W,size*1.5);g.clip();
    type(str,x,y+size*(1-a)*1.26,size,{...opts,alpha:Math.min(1,a*2.8)});
    g.restore();
  }
  function label(str,x,y,opts={}){
    type(str,x,y,phone?24*unit:22*unit,{font:"mono",space:.052,...opts});
  }
  function line(x1,y1,x2,y2,c=ivory,width=2*unit,alpha=1){
    g.save();g.globalAlpha*=alpha;g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore();
  }
  function frame(t,duration,part,tag,day=false) {
    // Keep the running header legible over the moving back rank.
    if(!day) shade(0,H*(phone?.142:.176),true,"6,8,6",.85);
    const fg=day?ink:ivory,accent=day?ink:acid;
    const y=phone?.065*H:.084*H;
    const size=phone?21*unit:19*unit;
    rect(margin,y-size*.72,size*.65,size*.65,accent);
    label("ROOKAXIS",margin+size*1.23,y,{color:fg});
    label(part+"  /  "+tag,W-margin,y,{align:"right",max:W-2*margin-189*unit,color:fg});
    const end=W-margin,w=end-margin,base=H-(phone?51:48)*unit;
    line(margin,base,end,base,fg,1.1*unit,.38);
    line(margin,base,margin+w*(t/duration),base,accent,3.1*unit);
    for(let i=0;i<=8;i++){
      const x=margin+i*w/8;
      line(x,base-6*unit,x,base+6*unit,fg,1.2*unit,.6);
    }
  }
  function headline(t,first,second,{x=margin,y=H*(phone?.223:.464),size=H*(phone?.094:.122),max=W*(phone?.87:.404),day=false,align="left",accent}={}){
    const color=day?ink:ivory;
    reveal(first,x,y,size,phase(t,.01,.52),{max,align,color});
    reveal(second,x,y+size*1.02,size*1.13,phase(t,.135,.665),{max,align,font:"serif",color:accent||(day?"#3a4925":acid)});
  }
  function note(t,text,{x=margin,y=H*(phone?.903:.846),day=false,align="left",max=W*(phone?.865:.418),size=(phone?34:39)*unit}={}) {
    reveal(text,x,y,size,phase(t,.34,.83),{font:"body",weight:465,align,max,color:day?ink:ivory});
  }
  function photo(name,x,y,width,height,{scroll=0,zoom=1,angle=0,alpha=1,offset=0,focus=.5,border=true,shadow=true}={}) {
    const source=photos[name];
    if (!source) throw Error("Missing capture "+name);
    const w=source.width,h=source.height;
    const fit=Math.max(width/w,height/h)*zoom;
    const cropW=Math.min(w,width/fit),cropH=Math.min(h,height/fit);
    const sx=(w-cropW)*focus,sy=(h-cropH)*clamp(scroll)+offset;
    g.save();
    g.globalAlpha*=clamp(alpha);g.translate(x+width/2,y+height/2);g.rotate(angle);
    if(shadow){
      g.shadowColor="#0006";g.shadowBlur=52*unit;g.shadowOffsetY=32*unit;
      rect(-width/2,-height/2,width,height,"#151715");
      g.shadowColor="transparent";
    }
    g.drawImage(source,sx,sy,cropW,cropH,-width/2,-height/2,width,height);
    if(border){
      g.lineWidth=1.3*unit;g.strokeStyle="#d0dac340";g.strokeRect(-width/2,-height/2,width,height);
    }
    g.restore();
  }
  function finish(t) {
    g.save();g.globalAlpha=.023;
    g.translate(-Math.floor(t*24)*43%96,-Math.floor(t*24)*67%96);
    rect(0,0,W+100,H+100,pattern);
    g.restore();
  }
  function track(stage,from,to,p,{color=acid,elbow=false,arrow=true,fade=1}={}) {
    const a=stage.project(from,.12),b=stage.project(to,.12);
    const mid=elbow?stage.project(from[0]+to[1],.12):b;
    const points=elbow?[a,mid,b]:[a,b];
    g.save();
    g.lineJoin=g.lineCap="round";
    g.globalAlpha*=fade;
    g.beginPath();g.moveTo(...a);
    for(let i=1;i<points.length;i++){
      const f=clamp(p*(points.length-1)-(i-1)),v=points[i-1],q=points[i];
      g.lineTo(mix(v[0],q[0],f),mix(v[1],q[1],f));
    }
    g.strokeStyle="#111813";g.lineWidth=unit*11;g.stroke();
    g.strokeStyle=color;g.lineWidth=unit*6;g.stroke();
    if(arrow&&p>.92){
      const v=points[points.length-2];
      g.translate(...b);g.rotate(Math.atan2(b[1]-v[1],b[0]-v[0]));
      g.fillStyle=color;
      g.beginPath();g.moveTo(7*unit,0);g.lineTo(-21*unit,-15*unit);g.lineTo(-21*unit,15*unit);g.closePath();g.fill();
    }
    g.restore();
  }
  return {W,H,u:unit,m:margin,g,photos,rect,paper,shade,type,label,reveal,line,frame,headline,note,photo,finish,track};
}
