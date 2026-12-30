"use client";
import { RotateCcw } from "lucide-react";
import { usePreferences } from "@/components/Preferences";
import { readStore, writeStore } from "@/lib/storage";
import { PLAY } from "@/lib/config";
import { defaultStyle, type Style } from "@/components/play/DeskContext";
import "./play.css";

export default function PlaygroundError({reset}:{reset:()=>void}){
  const {t}=usePreferences();
  return <main id="main" className="play-desk">
    <div className="desk-wrap playground-recovery" role="alert">
      <span className="label">ROOKAXIS / PLAYGROUND</span>
      <h1>{t("Let’s bring the board back.","বোর্ডটি আবার ফিরিয়ে আনি।")}</h1>
      <p>{t("The board could not be displayed. Retry with the Classic board, or open your game library.","বোর্ড দেখাতে সমস্যা হয়েছে। Classic বোর্ডে আবার চেষ্টা করুন অথবা খেলার লাইব্রেরি খুলুন।")}</p>
      <button type="button" className="desk-button highlight" onClick={()=>{
        const style=readStore<Style>("style",defaultStyle);
        writeStore("style",{...defaultStyle,...style,show3d:false});
        reset();
      }}><RotateCcw size={17}/>{t("Retry with Classic 2D","Classic 2D-তে আবার চেষ্টা করুন")}</button>
      <a className="desk-button" href={PLAY+"?mode=library"}>{t("Open game library","খেলার লাইব্রেরি খুলুন")}</a>
    </div>
  </main>;
}
