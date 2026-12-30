"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

// A field of particles in tilted elliptical orbits. Split front and back
// at the depth of the piece, so each strand crosses the silhouette naturally.
export default function Orbit() {
  const back=useRef<HTMLCanvasElement>(null);
  const front=useRef<HTMLCanvasElement>(null);
  const reduced=useReducedMotion();
  useEffect(()=>{
    const a=back.current!, b=front.current!;
    const bg=a.getContext("2d"), fg=b.getContext("2d");
    if(!bg||!fg) return;
    let w=1,h=1,frame=0,last=0,active=true,progress=0;
    let seed=227;
    function random() { seed=(seed*16807)%2147483647;return seed/2147483647; }
    const sparks=Array.from({length:530},()=>[random()-.5,random()-.5,random(),random()*6.28]);
    const table=Array.from({length:1152},(_,i)=>[Math.sin(i*Math.PI/576),Math.cos(i*Math.PI/576)]);
    function paint(t:number) {
      bg!.clearRect(0,0,w,h);fg!.clearRect(0,0,w,h);
      const cx=w*.497,cy=h*.503;
      const dim=Math.min(w,h);
      const size=dim/1060;
      for(const [x,y,r,p] of sparks) {
        const x0=cx+x*w*.94+Math.sin(t*.4+p)*9;
        const y0=cy+y*h*.94+Math.cos(t*.33+p)*13;
        const opacity=(.3+.7*Math.sin(p+t*.75)**2)*r*.69;
        bg!.globalAlpha=opacity;
        bg!.fillStyle=r>.965?"#c0f95c":"#fff";
        const diameter=Math.max(.72,(.9+2.2*r**5)*size);
        bg!.fillRect(x0,y0,diameter,diameter);
      }
      // Two flowing ribbons, with a sparse bright leading edge.
      const compact=window.innerWidth<740;
      const rows=compact?12:21;
      for(let line=0;line<rows;line++) {
        const l=line/rows;
        const rad=dim*(.305+.143*l);
        const lean=-.46+l*.15+Math.sin(t*.17)*.038;
        const co=Math.cos(lean),si=Math.sin(lean);
        const flow=t*.088+.28*l;
        const sc=Math.sin(flow),cc=Math.cos(flow);
        const count=compact?8:6;
        for(let i=0;i<table.length;i+=count) {
          const [ss,cs]=table[i];
          const u=ss*cc+cs*sc, v=cs*cc-ss*sc;
          const bend=2*u*v;
          const twist=u*u-v*v;
          const x=rad*v*(1-.053*bend);
          const y=rad*(u*(.255+.127*l)+.117*twist+.095*l*bend)+size*line*1.72;
          const px=cx+x*co-y*si,py=cy+y*co+x*si;
          const layer=u>.01?fg!:bg!;
          const edge=1-Math.abs(u);
          const alpha=Math.min(1,.05+edge*.52+.23*Math.max(0,cs));
          const sparse=line===3||line===10;
          layer.fillStyle=sparse&&i%24===0?"#ccff57":"#e9efe1";
          layer.globalAlpha=alpha*(sparse?1:.37+.38*(1-l))*(u>.15?.67:1);
          const dot=Math.max(.71,(sparse?2.62:1.66)*size*(.89+.34*edge));
          layer.fillRect(px-dot*.5,py-dot*.5,dot,dot);
        }
      }
      bg!.globalAlpha=fg!.globalAlpha=1;
    }
    function loop(now:number) {
      if(!active||reduced) return;
      if(now-last>37) {
        progress+=Math.min(.1,(now-last)/1000);
        last=now;
        paint(progress);
      }
      frame=requestAnimationFrame(loop);
    }
    function resize(){
      w=a.clientWidth;h=a.clientHeight;
      const dpr=Math.min(1.55,window.devicePixelRatio||1);
      for(const item of [a,b]) {
        item.width=Math.round(w*dpr);
        item.height=Math.round(h*dpr);
        item.getContext("2d")!.setTransform(dpr,0,0,dpr,0,0);
      }
      paint(progress);
    }
    const ro=new ResizeObserver(resize);
    const io=new IntersectionObserver(([entry])=>{
      active=entry.isIntersecting;
      cancelAnimationFrame(frame);
      if(active&&!reduced) frame=requestAnimationFrame(loop);
    });
    ro.observe(a);io.observe(a);resize();
    return ()=>{ro.disconnect();io.disconnect();cancelAnimationFrame(frame);};
  },[reduced]);
  return <><canvas aria-hidden="true" className="orbit orbit-back" ref={back}/><canvas aria-hidden="true" className="orbit orbit-front" ref={front}/></>;
}
