"use client";
import { ArrowUpRight, Plus } from "lucide-react";
import { useState } from "react";
import { usePreferences } from "./Preferences";
import { Reveal } from "./Common";
import { PLAY, RELEASE_PAGE } from "@/lib/config";

export default function Faq(){
  const {t,cue}=usePreferences();
  const [open,set]=useState<number|null>(0);
  const items=[
    [t("Where does Rookaxis work?","রুকঅ্যাক্সিস কোথায় ব্যবহার করব?"),
      t("The extension is built for desktop Chrome, Edge and Brave on Chess.com and Lichess. On a phone, you can still use the playground here to play, solve puzzles and explore openings.","ডেস্কটপের Chrome, Edge ও Brave-এ Chess.com আর Lichess-এর জন্য এক্সটেনশনটি তৈরি। ফোন থেকেও এই সাইটের প্লেগ্রাউন্ডে দাবা খেলা, পাজল সমাধান আর ওপেনিং অনুশীলন করা যায়।")],
    [t("Can I try it before installing?","ইনস্টল করার আগে দেখে নিতে পারি?"),
      t("Yes. The interactive tour shows how to read a line. The separate playground runs Stockfish in your browser and lets you bring a game in as PGN or set up a position with FEN. Leela and Maia are in the extension.","হ্যাঁ। ডেমোতে চাল আর তার ব্যাখ্যা দেখুন। প্লেগ্রাউন্ডে ব্রাউজারের ভেতরই Stockfish চলে। PGN থেকে খেলা বা FEN থেকে পজিশন এনে দেখতে পারেন। Leela আর Maia পাবেন এক্সটেনশনে।")],
    [t("When can I use engine analysis?","ইঞ্জিন বিশ্লেষণ কখন ব্যবহার করব?"),
      t("Use it for personal study, analysis of completed games and practice where assistance is allowed. Keep it off during live games against other people. Always follow the rules of the platform and event.","নিজের পড়াশোনা, শেষ হওয়া খেলা পর্যালোচনা আর অনুমতি আছে এমন অনুশীলনে ব্যবহার করুন। অন্য মানুষের সঙ্গে লাইভ ম্যাচ চলার সময় বন্ধ রাখুন। যে প্ল্যাটফর্ম আর ইভেন্টে খেলছেন তার নিয়ম মেনে চলুন।")],
    [t("What stays on my device?","কোন তথ্য আমার ডিভাইসে থাকে?"),
      t("The playground engine runs locally; your library and studies stay in this browser. Online rooms store display names, moves, clocks and private reconnect keys on the room server. The latest 20 completed rounds per room stay for up to 7 days and are visible to anyone with its code. The extension’s optional online opening and endgame lookups send positions to external services.","প্লেগ্রাউন্ডের ইঞ্জিন এই ডিভাইসেই চলে; লাইব্রেরি ও স্টাডি এই ব্রাউজারে থাকে। অনলাইন রুম সার্ভারে নাম, চাল, ঘড়ি ও ব্যক্তিগত reconnect key রাখা হয়। রুমের সর্বশেষ ২০টি শেষ হওয়া রাউন্ড সর্বোচ্চ ৭ দিন থাকে; কোড জানা যে কেউ দেখতে পারেন। এক্সটেনশনে অনলাইন ওপেনিং বা এন্ডগেম তথ্য চাইলে পজিশন বাইরের সেবায় যায়।")],
    [t("Why did I get a ZIP file?","ZIP ফাইল ডাউনলোড হলো কেন?"),
      t("This release installs manually. Extract the ZIP before selecting Load unpacked. If the browser says it cannot find the manifest, open the extracted folder and choose the inner folder containing manifest.json.","এই সংস্করণটি হাতে ইনস্টল করতে হয়। Load unpacked বাছার আগে ZIP খুলে নিন। ম্যানিফেস্ট পাওয়া না গেলে ফোল্ডারটি খুলে ভেতরের যে ফোল্ডারে manifest.json আছে সেটি বেছে নিন।")],
    [t("How do I update or remove it?","আপডেট বা সরাব কীভাবে?"),
      t("For an update, download the new release, replace the files inside the same installation folder, then click Reload on the extension card. To uninstall, choose Remove on that card in your browser’s extensions page.","আপডেটের জন্য নতুন রিলিজ ডাউনলোড করে আগের ফোল্ডারের ফাইলগুলো বদলে নিন। ব্রাউজারের এক্সটেনশন পেজে রুকঅ্যাক্সিস কার্ডে Reload চাপুন। আনইনস্টল করতে একই কার্ডে Remove চাপুন।")]
  ];
  const links=[
    ["#install",t("See installation steps","ইনস্টল করার ধাপ দেখুন")],
    [PLAY,t("Try the playground","প্লেগ্রাউন্ড খুলুন")],
    ["#playground",t("Practise with this puzzle","এই পাজলে অনুশীলন করুন")],
    [PLAY+"?mode=analysis",t("Open your study desk","বিশ্লেষণের বোর্ড খুলুন")],
    ["#install",t("Follow the install guide","ইনস্টল নির্দেশনা দেখুন")],
    [RELEASE_PAGE,t("View releases on GitHub","গিটহাবে রিলিজ দেখুন")]
  ];
  return <section id="faq" className="light questions" aria-labelledby="faq-heading">
    <div className="wrap">
      <div className="chapter label"><span>{t("Frequently asked","সাধারণ জিজ্ঞাসা")}</span><span>01 — 0{items.length}</span></div>
      <div className="faq-layout">
        <div className="faq-intro"><Reveal><h2 id="faq-heading" className="section-title">{t("Good to","জেনে")} <em className="em">{t("know.","নিন।")}</em></h2></Reveal><p>{t("A few answers before your next move.","পরের চালের আগে কিছু প্রশ্নের উত্তর।")}</p></div>
        <div className="accordions">
          {items.map(([question,answer],i)=><div className="question" key={i}>
            <h3><button id={"question-"+i} aria-expanded={open===i} aria-controls={"answer-"+i} onClick={()=>{set(open===i?null:i);cue("switch");}}>
              <span className="label question-number" aria-hidden="true">0{i+1}</span><span>{question}</span><Plus size={23} strokeWidth={1.55}/>
            </button></h3>
            <div id={"answer-"+i} role="region" aria-labelledby={"question-"+i} className="response" aria-hidden={open!==i} inert={open!==i}>
              <div><p>{answer}</p><a className="text-link" href={links[i][0]}>{links[i][1]}<ArrowUpRight size={16}/></a></div>
            </div>
          </div>)}
        </div>
      </div>
    </div>
  </section>;
}
