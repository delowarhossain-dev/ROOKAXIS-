"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowDownToLine, ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PLAY, withBasePath } from "@/lib/config";
import { Wordmark } from "./Common";
import { usePreferences } from "./Preferences";

export default function Nav() {
  const {bn,setBn,sound,toggleSound,t,cue}=usePreferences();
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState("overview");
  const [pastTop,setPastTop]=useState(false);
  const path=usePathname();
  const playing=/\/play\/?$/.test(path);
  const toggle=useRef<HTMLButtonElement>(null);
  const header=useRef<HTMLElement>(null);
  const home=path==="/"?"":withBasePath("/");
  const links=playing?[
    ["overview",t("Overview","পরিচিতি")],
    ["features",t("Features","ফিচার")],
    ["playground",t("Playground","প্লেগ্রাউন্ড")],
    ["install",t("Install","ইনস্টল")],
    ["faq",t("FAQ","জিজ্ঞাসা")]
  ]:[
    ["film",t("Film","ফিল্ম")],
    ["features",t("Features","ফিচার")],
    ["playground",t("Try a puzzle","পাজল খেলুন")],
    ["desk",t("Playground","প্লেগ্রাউন্ড")]
  ];
  useEffect(()=>{
    const sections=Array.from(document.querySelectorAll<HTMLElement>("main section[id]"));
    function scroll(){
      setPastTop(window.scrollY>12);
      const current=sections.filter(el=>el.getBoundingClientRect().top<=Math.min(240,window.innerHeight*.36)).pop();
      setActive(playing?"playground":current?.id||"overview");
    }
    scroll();
    window.addEventListener("scroll",scroll,{passive:true});
    return ()=>window.removeEventListener("scroll",scroll);
  },[playing]);
  useEffect(()=>{
    if(!open) return;
    function key(e:KeyboardEvent){if(e.key==="Escape"){setOpen(false);toggle.current?.focus();}}
    function out(e:Event){if(!header.current?.contains(e.target as Node))setOpen(false);}
    document.addEventListener("keydown",key);
    document.addEventListener("pointerdown",out);
    document.addEventListener("focusin",out);
    return ()=>{
      document.removeEventListener("keydown",key);
      document.removeEventListener("pointerdown",out);
      document.removeEventListener("focusin",out);
    };
  },[open]);
  const close=()=>{setOpen(false);cue("switch");};
  const menu=links.map(([id,label])=><a key={id} onClick={close} href={id==="desk"||(playing&&id==="playground")?PLAY:home+"#"+id}
    aria-current={active===id?"location":undefined}>
    <span>{label}</span>{(id==="desk"||(playing&&id==="playground"))&&<ArrowUpRight size={13}/>}
  </a>);
  return <header className={"site-header"+(!playing?" home-nav":"")+(pastTop||open||playing?" solid":"")} ref={header}>
    <div className="wrap nav-inner">
      <a href={home+"#overview"} className="brand" aria-label={t("Rookaxis home","রুকঅ্যাক্সিস হোম")} onClick={close}><Wordmark/></a>
      <nav className="desktop-links" aria-label={t("Main","প্রধান")}>{menu}</nav>
      <div className="nav-tools">
        <button type="button" className="sound" onClick={toggleSound} aria-pressed={sound} aria-label={t("Sound effects","সাউন্ড এফেক্ট")}>
          <i aria-hidden="true">{[6,13,19,10,15,7].map((height,i)=><b key={i} style={{height,animationDelay:-i*.16+"s"}}/>)}</i>
          <span>{sound?t("Sound on","সাউন্ড চালু"):t("Sound off","সাউন্ড বন্ধ")}</span>
        </button>
        <button type="button" className="language" lang={bn?"en":"bn"} onClick={()=>{setBn(!bn);cue("switch");}}
          title={t("বাংলা","English")} aria-label={t("বাংলায় দেখুন","View in English")}>{bn?"EN":"বাংলা"}</button>
        <a className="nav-action" href={home+"#install"} onClick={close}>
          <span>{t("Get extension","ডাউনলোড")}</span><ArrowDownToLine size={16} strokeWidth={1.9}/>
        </a>
        <button className="menu-toggle" type="button" ref={toggle} aria-expanded={open}
          aria-controls={open?"mobile-nav":undefined} aria-label={open?t("Close menu","মেনু বন্ধ করুন"):t("Open menu","মেনু খুলুন")}
          onClick={()=>{setOpen(!open);cue("switch");}}>{open?<X/>:<Menu/>}</button>
      </div>
    </div>
    <AnimatePresence>{open&&<motion.nav className="mobile-links" id="mobile-nav" aria-label={t("Mobile","মোবাইল")}
      initial={{height:0}} animate={{height:"auto"}} exit={{height:0}} transition={{duration:.3,ease:[.2,.8,.3,1]}}>
      <div className="wrap">{menu}{!playing&&<><a href="#install" onClick={close}>{t("Install guide","ইনস্টল নির্দেশনা")}<ArrowUpRight size={18}/></a><a href="#faq" onClick={close}>{t("Questions & answers","প্রশ্ন ও উত্তর")}<ArrowUpRight size={18}/></a></>}</div>
    </motion.nav>}</AnimatePresence>
  </header>;
}
