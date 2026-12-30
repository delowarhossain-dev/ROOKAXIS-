"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { DOWNLOAD_URL, PLAY, RELEASE, RELEASE_PAGE } from "@/lib/config";
import { CopyButton, DownloadButton, Reveal } from "./Common";
import { usePreferences } from "./Preferences";

const browsers = ["Chrome","Edge","Brave"];
export default function Install(){
  const {t,cue}=usePreferences();
  const [browser,set]=useState(0);
  useEffect(()=>{
    if(/Edg\//.test(navigator.userAgent))set(1);
    else if("brave" in navigator)set(2);
  },[]);
  const url=browsers[browser].toLowerCase()+"://extensions/";
  return <section id="install" className="light setup" aria-labelledby="install-heading">
    <div className="wrap">
      <div className="chapter label"><span>{t("Installation","ইনস্টলেশন")}</span><span>{t("Desktop browsers","ডেস্কটপ ব্রাউজার")}</span></div>
      <div className="install-layout">
        <div className="install-copy">
          <Reveal><h2 id="install-heading" className="section-title">{t("Get","নিন")} <em className="em" lang="en">Rookaxis.</em></h2></Reveal>
          <p>{t("A desktop extension for Chrome, Edge and Brave. Choose your browser and follow the three steps below.","ডেস্কটপের Chrome, Edge ও Brave-এর জন্য এক্সটেনশন। ব্রাউজার বেছে নিচের তিনটি ধাপ অনুসরণ করুন।")}</p>
          <div className="desktop-download"><div className="install-actions"><DownloadButton/><CopyButton text={DOWNLOAD_URL} label={t("Copy download link","ডাউনলোড লিংক কপি")}/></div></div>
          <div className="phone-handoff">
            <p>{t("On your phone? The extension installs on a computer. Copy the download link for later, or play right here.","ফোন থেকে দেখছেন? এক্সটেনশনটি কম্পিউটারে ইনস্টল করতে হবে। পরে ব্যবহারের জন্য লিংক কপি করুন, অথবা এখানেই খেলুন।")}</p>
            <div className="install-actions"><CopyButton text={DOWNLOAD_URL} label={t("Copy desktop download link","কম্পিউটারের জন্য লিংক কপি")}/><a className="text-link" href={PLAY}>{t("Play in browser","ব্রাউজারেই খেলুন")}<ArrowUpRight size={17}/></a></div>
          </div>
          <div className="file-info mono">v{RELEASE.version} <i/> {RELEASE.zipSizeMB} MiB <i/> ZIP</div>
          <details className="package-info">
            <summary>{t("File details","ফাইলের তথ্য")} <ChevronDown size={15}/></summary>
            <div>
              <p className="mono">{RELEASE.zipFileName}</p>
              <p className="label">SHA-256</p>
              <code>{RELEASE.sha256}</code>
              <div className="package-actions"><CopyButton text={RELEASE.sha256} label={t("Copy hash","হ্যাশ কপি")}/>
                <a href={RELEASE_PAGE} className="text-link" target="_blank" rel="noopener noreferrer">{t("GitHub release","গিটহাব রিলিজ")}<ArrowUpRight size={15}/></a>
              </div>
            </div>
          </details>
        </div>
        <div className="guide">
          <div role="group" aria-label={t("Choose desktop browser","ডেস্কটপ ব্রাউজার বেছে নিন")} className="platforms">
            {browsers.map((name,i)=><button key={name} type="button" aria-pressed={browser===i} onClick={()=>{set(i);cue("switch");}} lang="en">
              {browser===i&&<motion.i layoutId="which-browser" transition={{type:"spring",duration:.38,bounce:.13}}/>}<span>{name}</span>
            </button>)}
          </div>
          <div className="install-schematic" role="img" aria-label={t("Guide: enable Developer mode, then choose Load unpacked in your browser’s extension manager.","নির্দেশনা: ব্রাউজারের এক্সটেনশন পেজে Developer mode চালু করে Load unpacked বেছে নিন।")}>
            <div className="install-schematic-head" aria-hidden="true"><span lang="en">{browsers[browser]} / Extensions</span><span className="label">{t("Guide","নির্দেশনা")}</span></div>
            <div className="install-schematic-body" aria-hidden="true"><span className="guide-switch" lang="en">Developer mode <i/></span><span className="guide-load" lang="en">Load unpacked</span></div>
          </div>
          <ol className="guide-steps">
            <li>
              <h3>{t("Extract the ZIP","ZIP ফাইলটি এক্সট্র্যাক্ট করুন")}</h3>
              <p>{t("Keep the extracted folder somewhere permanent. Your browser will load the extension from there.","ফোল্ডারটি স্থায়ী একটি জায়গায় রাখুন। এখান থেকেই ব্রাউজার এক্সটেনশন লোড করবে।")}</p>
            </li>
            <li>
              <h3>{t("Open extensions in "+browsers[browser],browsers[browser]+"-এর এক্সটেনশন পেজ খুলুন")}</h3>
              <p>{t("Paste this address into a new tab, then turn on Developer mode.","নতুন ট্যাবে এই ঠিকানা পেস্ট করে Developer mode চালু করুন।")}</p>
              <div className="install-url"><code aria-live="polite">{url}</code><CopyButton text={url} key={url}/></div>
            </li>
            <li>
              <h3>{t("Choose “Load unpacked”","“Load unpacked” বেছে নিন")}</h3>
              <p>{t("Select the folder that contains manifest.json. Open a finished game on Chess.com or Lichess and refresh the tab to start your review.","যে ফোল্ডারে manifest.json আছে সেটি দেখিয়ে দিন। Chess.com বা Lichess-এ শেষ হওয়া একটি খেলা খুলে ট্যাব রিফ্রেশ করুন।")}</p>
            </li>
          </ol>
        </div>
      </div>
    </div>
  </section>;
}
