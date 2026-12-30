"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownToLine, Check, Copy, X } from "lucide-react";
import { motion } from "motion/react";
import { DOWNLOAD_URL } from "@/lib/config";
import { usePreferences } from "./Preferences";

export function Emblem() {
  return <svg width="36" height="36" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
    <path d="M1 2h8v6h5V2h8v6h5V2h8v10l-6.5 5H7.5L1 12zM8 19h20l2.5 9h-25zM2 30h32v4H2z" />
  </svg>;
}
export function Wordmark() {
  return <span className="wordmark" lang="en"><Emblem/>Rookaxis</span>;
}
export function DownloadButton({short=false}: {short?:boolean}) {
  const { t, cue } = usePreferences();
  return <a className="action primary" href={DOWNLOAD_URL} onClick={() => cue("open")}>
    <span>{short ? t("Download ZIP", "ZIP ডাউনলোড") : t("Download extension", "এক্সটেনশন ডাউনলোড")}</span>
    <ArrowDownToLine size={19} strokeWidth={1.8} />
  </a>;
}

export function CopyButton({text,label}:{text:string;label?:string}) {
  const { t, cue } = usePreferences();
  const [status, setStatus] = useState<"idle"|"done"|"failed">("idle");
  useEffect(() => {
    if (status === "idle") return;
    const id=setTimeout(() => setStatus("idle"),2500);
    return () => clearTimeout(id);
  }, [status]);
  async function copy(){
    try {
      await navigator.clipboard.writeText(text);
      setStatus("done");
      cue("success");
    } catch { setStatus("failed"); }
  }
  return <button type="button" className="copy" onClick={copy} aria-live="polite" title={text}>
    {status==="done"? <Check size={15}/>:<Copy size={15}/>}
    {status==="done"?t("Copied","কপি হয়েছে"):status==="failed"?t("Select and copy manually","লেখাটি সিলেক্ট করে কপি করুন"):label || t("Copy","কপি")}
  </button>;
}

export function Modal({title,onClose,children,media=false}:{title:string;onClose:()=>void;children:React.ReactNode;media?:boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { t } = usePreferences();
  useEffect(() => {
    const node=ref.current!;
    const lastStyle=document.documentElement.style.overflow;
    node.showModal();
    document.documentElement.style.overflow="hidden";
    return () => {node.close();document.documentElement.style.overflow=lastStyle;};
  },[]);
  return <dialog aria-labelledby={titleId} className={"modal"+(media?" film-modal":"")} ref={ref}
    onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}} onClick={event=>{if(event.target===event.currentTarget) onClose();}}>
    <div>
      <div className="modal-head"><h2 id={titleId}>{title}</h2>
        <button type="button" className="circle" onClick={onClose} aria-label={t("Close","বন্ধ করুন")}><X size={20}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Reveal({ children, className="", delay=0 }:{children:React.ReactNode; className?:string;delay?:number}) {
  return <motion.div className={className} initial={{y:24}} whileInView={{y:0}}
    viewport={{once:true, margin:"0px 0px -5% 0px"}}
    transition={{duration:.82,ease:[.19,1,.22,1],delay}}>{children}</motion.div>;
}
