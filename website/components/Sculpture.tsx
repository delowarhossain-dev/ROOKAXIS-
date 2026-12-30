"use client";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Rotate3D } from "lucide-react";
import { usePreferences } from "./Preferences";
import { withBasePath } from "@/lib/config";
import type { createSculpture } from "@/lib/sculpture";

type Viewer=Awaited<ReturnType<typeof createSculpture>>;
export default function Sculpture({piece,label,onFallback}:{piece:string;label:string;onFallback:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const root=useRef<HTMLDivElement>(null);
  const [failed,setFailed]=useState(false);
  const {cue,t}=usePreferences();
  const reduced=useReducedMotion();
  const fallback=useRef(onFallback);
  fallback.current=onFallback;
  useEffect(()=>{
    const view=root.current!,node=canvas.current!;
    if(failed){
      const advance=(event:KeyboardEvent)=>{
        if(event.key==="Enter"||event.key===" "){event.preventDefault();fallback.current();}
      };
      view.addEventListener("keydown",advance);
      return ()=>view.removeEventListener("keydown",advance);
    }
    let viewer:Viewer|null=null,live=true,loading=false,gripped=false;
    let turn=0,target=0,rest=0,frame=0,id=-1,origin=0,from=0;
    function draw(time:number) {
      frame=0;
      if (!viewer||!live) return;
      if(!gripped && rest>0 && time>rest) {
        target=Math.round(target/(Math.PI*2))*Math.PI*2;
        rest=0;
      }
      const dist=target-turn;
      turn+=reduced?dist:dist*(gripped?.52:.12);
      viewer.render(turn);
      if (Math.abs(dist)>.002||rest>0) frame=requestAnimationFrame(draw);
      else if(!gripped&&Math.abs(Math.sin(turn/2))<.006) view.classList.remove("live");
    }
    function animate() {
      if(!viewer||!live) return;
      view.classList.add("live");
      if(!frame) frame=requestAnimationFrame(draw);
    }
    async function load() {
      if(viewer||loading||!live) return;
      loading=true;
      try {
        const module=await import("@/lib/sculpture");
        if(!live) return;
        const result=await module.createSculpture(node,piece);
        if(!live){result.dispose();return;}
        viewer=result;
        if(gripped||target!==turn){
          if(rest>0)rest=performance.now()+1600;
          animate();
        }
      } catch { if(live)setFailed(true); }
    }
    function down(event:PointerEvent) {
      if(event.button!==0||!event.isPrimary)return;
      void load();
      origin=event.clientX;
      from=turn;
      gripped=true;
      id=event.pointerId;
      view.setPointerCapture(id);
      rest=0;
      target=turn;
      animate();
    }
    function move(event:PointerEvent){
      if(gripped && event.pointerId===id) {
        target=from+(event.clientX-origin)*6.28/Math.max(view.clientWidth*.77,180);
        animate();
      }
    }
    function up(event:PointerEvent) {
      if(!gripped||event.pointerId!==id)return;
      gripped=false;
      if(Math.abs(target-from)<.035&&event.type==="pointerup") { target+=reduced?.55:2*Math.PI;cue("reveal"); }
      rest=performance.now()+1600;
      animate();
    }
    function key(event:KeyboardEvent) {
      if(!["Enter"," ","ArrowRight","ArrowLeft","Home"].includes(event.key))return;
      event.preventDefault();
      void load();
      target=event.key==="Home"?0:target+(event.key==="ArrowLeft"?-.67:.67);
      rest=performance.now()+2000;
      animate();
    }
    function lost() {
      view.classList.remove("live");
      setFailed(true);
    }
    node.addEventListener("webglcontextlost", lost);
    view.addEventListener("pointerenter",load);
    view.addEventListener("focus",load);
    view.addEventListener("pointerdown",down);
    view.addEventListener("pointermove",move);
    view.addEventListener("pointerup",up);
    view.addEventListener("pointercancel",up);
    view.addEventListener("lostpointercapture",up);
    view.addEventListener("keydown",key);
    return ()=>{
      live=false;
      cancelAnimationFrame(frame);viewer?.dispose();
      view.classList.remove("live");
      node.removeEventListener("webglcontextlost", lost);
      view.removeEventListener("pointerenter",load);
      view.removeEventListener("focus",load);
      view.removeEventListener("pointerdown",down);
      view.removeEventListener("pointermove",move);
      view.removeEventListener("pointerup",up);
      view.removeEventListener("pointercancel",up);
      view.removeEventListener("lostpointercapture",up);
      view.removeEventListener("keydown",key);
    };
  },[piece,reduced,cue,failed]);
  return <div className={"sculpture "+piece+(failed?" flat":"")} ref={root} role="button" tabIndex={0}
    onClick={failed?()=>fallback.current():undefined}
    aria-label={failed?t("Next piece","পরের ঘুঁটি"):t("Rotate the "+label+". Drag or use the arrow keys.","ঘুঁটি ঘোরাতে টানুন বা তীর চিহ্নের কী চাপুন।")}>
    <img src={withBasePath("/studio/"+piece+".webp")} alt="" width="1400" height="1400" draggable={false} fetchPriority="high"/>
    <canvas aria-hidden="true" ref={canvas}/>
    <span className="drag-label label"><Rotate3D size={16}/>{failed?t("Next piece","পরের ঘুঁটি"):t("Drag to rotate","ঘোরাতে টানুন")}</span>
  </div>;
}
