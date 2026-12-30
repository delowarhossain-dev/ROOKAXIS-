"use client";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { PLAY, RELEASE_PAGE, REPO } from "@/lib/config";
import { DownloadButton, Emblem } from "./Common";
import { usePreferences } from "./Preferences";

export default function Footer(){
  const {t}=usePreferences();
  const root=useRef<HTMLElement>(null);
  const reduce=useReducedMotion();
  const {scrollYProgress}=useScroll({target:root,offset:["start end","end end"]});
  const y=useTransform(scrollYProgress,[0,1],["23%","0%"]);
  return <footer className="end" ref={root}>
    <div className="wrap">
      <div className="end-top">
        <div><h2>{t("Your move.","এবার আপনার চাল।")}</h2><p className="end-invite">{t("Take a closer look at your chess.","নিজের দাবাকে আরেকটু কাছ থেকে দেখুন।")}</p><div className="end-actions"><DownloadButton short/><a className="text-link" href={PLAY}>{t("Play in your browser","ব্রাউজারেই খেলুন")}<ArrowUpRight size={17}/></a></div></div>
        <nav aria-label={t("Footer","ফুটার")}>
          <a href="#film">{t("Watch the film","ফিল্ম দেখুন")}</a>
          <a href="#features">{t("Features","ফিচার")}</a>
          <a href={PLAY}>{t("Playground","প্লেগ্রাউন্ড")}<ArrowUpRight size={15}/></a>
          <a href="#install">{t("Install","ইনস্টল")}</a>
          <a href="#faq">{t("FAQ","জিজ্ঞাসা")}</a>
        </nav>
        <nav aria-label={t("Project links","প্রজেক্ট লিংক")}>
          <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub<ArrowUpRight size={15}/></a>
          <a href={RELEASE_PAGE} target="_blank" rel="noopener noreferrer">{t("Releases","রিলিজ")}<ArrowUpRight size={15}/></a>
          <a href={REPO+"/issues"} target="_blank" rel="noopener noreferrer">{t("Report an issue","সমস্যা জানান")}<ArrowUpRight size={15}/></a>
        </nav>
        <a className="circle" aria-label={t("Back to top","উপরে ফিরুন")} href="#overview"><ArrowUp size={21}/></a>
      </div>
      <div className="end-logo" aria-hidden="true">
        <motion.div lang="en" style={reduce?{}:{y}}><Emblem/>Rookaxis</motion.div>
      </div>
      <div className="end-note">
        <span lang="en">© {new Date().getFullYear()} Rookaxis</span>
        <span>{t("Independent project. No affiliation with Chess.com or Lichess.","স্বতন্ত্র প্রকল্প। Chess.com বা Lichess-এর সঙ্গে কোনো আনুষ্ঠানিক সম্পর্ক নেই।")}</span>
      </div>
    </div>
  </footer>;
}
