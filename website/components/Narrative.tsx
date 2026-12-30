"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronRight, Globe, MoveUpRight } from "lucide-react";
import { Chess } from "@/lib/chess";
import { PLAY, withBasePath } from "@/lib/config";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { usePreferences } from "./Preferences";
import Board from "./Board";

const moves = ["e4", "e5", "Nf3", "d6", "Bc4", "Bg4", "Nc3", "g6", "Nxe5", "Bxd1", "Bxf7+", "Ke7", "Nd5#"];
const positions = [9, 10, 11, 13].map(ply => {
  const game = new Chess();
  for (const move of moves.slice(0, ply)) game.move(move);
  const last = game.history({ verbose: true }).at(-1)!;
  return { fen: game.fen(), last: { from: last.from, to: last.to }, san: last.san };
});

export function Perspective() {
  const { t } = usePreferences();
  return <section id="perspective" className="perspective narrative-scene" data-scene aria-labelledby="perspective-title">
    <div className="wrap perspective-layout">
      <div className="perspective-copy">
        <p className="label" data-reveal>{t("The game ends. The discovery begins.", "খেলা শেষ। এবার আবিষ্কারের শুরু।")}</p>
        <h2 id="perspective-title" data-reveal>{t("There’s more", "প্রতিটি চালের")}<br/>{t("in every", "পেছনেই আছে")} <em className="em">{t("move.", "আরও গল্প।")}</em></h2>
        <p className="perspective-intro" data-reveal>{t("The move you almost played. The threat you didn’t see. The idea worth remembering. Rookaxis gives those moments somewhere to go.", "যে চালটি প্রায় দিয়েই ফেলেছিলেন। যে হুমকি চোখ এড়িয়ে গিয়েছিল। যে ভাবনাটি মনে রাখা দরকার। রুকঅ্যাক্সিসে ফিরে দেখুন সেই মুহূর্তগুলো।")}</p>
        <a className="text-link" href="#journey" data-reveal>{t("Follow one idea", "একটি ভাবনার পিছু নিন")}<ArrowDown size={17}/></a>
      </div>
      <div className="perspective-object" aria-hidden="true">
        <div className="perspective-grid"/>
        <span className="perspective-number">64</span>
        <img src={withBasePath("/studio/atelier-knight.webp")} alt="" width="1120" height="1120" loading="lazy"/>
        <span className="object-note label">{t("Squares. Endless possibilities.", "ঘর। অগণিত সম্ভাবনা।")}</span>
        <span className="object-cross object-cross-a">+</span><span className="object-cross object-cross-b">+</span>
      </div>
    </div>
    <div className="perspective-foot wrap label"><span>R / 002</span><span>{t("Look closer. Think further.", "কাছে থেকে দেখুন। আরও দূরে ভাবুন।")}</span><MoveUpRight size={20}/></div>
  </section>;
}

export function StudyJourney() {
  const { t } = usePreferences();
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const chapters = useRef<(HTMLElement | null)[]>([]);
  const steps = [
    ["Look past the obvious.", "যা দেখা যাচ্ছে, তারও পরে দেখুন।", "5. Nxe5", "A knight takes a pawn. A queen is left undefended. Before judging the move, follow the idea.", "ঘোড়া একটি বোড়ে নিল। মন্ত্রী পড়ে রইল অরক্ষিত। চালটির বিচার করার আগে, ভাবনাটা অনুসরণ করুন।", "Notice the imbalance", "অবস্থানের পার্থক্য খুঁজুন"],
    ["Ask a better question.", "প্রশ্নটা আরেকটু গভীর হোক।", "5… Bxd1", "Black takes the queen. Material tells one story; the exposed king tells another. What can White do with the next tempo?", "কালো মন্ত্রী নিল। ঘুঁটির হিসাবে এক গল্প, অরক্ষিত রাজার অবস্থানে আরেক গল্প। পরের চালে সাদা কী করতে পারে?", "Compare the possibilities", "বিকল্প সম্ভাবনা মিলিয়ে দেখুন"],
    ["Follow the forcing line.", "বাধ্যতামূলক চালের পথ ধরুন।", "6. Bxf7+", "Check changes the conversation. The king must move to e7, and the pieces begin to work as one.", "কিস্তি বদলে দিল পরিস্থিতি। রাজাকে e7-এ যেতেই হবে। এবার ঘুঁটিগুলো একসঙ্গে কাজ করতে শুরু করল।", "Understand the reply", "প্রতিপক্ষের উত্তর বুঝুন"],
    ["Keep the idea. Use it again.", "ভাবনাটি মনে রাখুন। আবার কাজে লাগান।", "7. Nd5#", "Two knights and a bishop finish the game. The lesson is bigger than the combination: activity and king safety can matter more than material.", "দুই ঘোড়া আর এক হাতিতেই কিস্তিমাত। শুধু চালের ক্রম নয়, শিখে রাখুন ভাবনাটি: সক্রিয় ঘুঁটি আর রাজার নিরাপত্তা অনেক সময় ঘুঁটির সংখ্যার চেয়ে জরুরি।", "Turn insight into practice", "বোঝা থেকে অনুশীলনে যান"]
  ];
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.chapter));
    }, { rootMargin: "-32% 0px -34% 0px", threshold: 0 });
    chapters.current.forEach(node => { if (node) observer.observe(node); });
    return () => observer.disconnect();
  }, []);
  function choose(index: number) {
    setActive(index);
    chapters.current[index]?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  }
  return <section id="journey" className="study-journey" aria-labelledby="journey-title">
    <div className="wrap">
      <div className="narrative-heading" data-reveal><p className="label">{t("One position. A different perspective.", "একটি অবস্থান। অন্য এক দৃষ্টিভঙ্গি।")}</p><h2 id="journey-title">{t("Don’t just see it.", "শুধু দেখলেই হবে না।")}<br/><em className="em">{t("See through it.", "ভেতরের ভাবনাটাও বুঝুন।")}</em></h2><p>{t("Scroll through Légal’s mate. Four moments that show what it means to study a game.", "স্ক্রল করে দেখুন লিগালের মাত। চারটি মুহূর্তে বুঝুন, একটি খেলা থেকে কীভাবে শেখা যায়।")}</p></div>
      <div className="journey-layout">
        <div className="journey-desk">
          <div className="journey-desk-top label"><span>{t("Légal’s mate / annotated study", "লিগালের মাত / টীকা সহ পাঠ")}</span><span>0{active + 1} / 04</span></div>
          <div className="journey-board-frame"><div className="journey-board" key={active}><Board fen={positions[active].fen} last={positions[active].last} label={t("Study position: ", "পাঠের অবস্থান: ") + positions[active].san} theme="sand"/></div><span className="journey-notation" lang="en">{positions[active].san}</span></div>
          <div className="journey-select" aria-label={t("Study chapters", "পাঠের অধ্যায়")}>{steps.map((step, index) => <button key={index} type="button" onClick={() => choose(index)} aria-current={active === index ? "step" : undefined} aria-label={t("Chapter ", "অধ্যায় ") + (index + 1) + ": " + t(step[0], step[1])}><span className="mono">0{index + 1}</span><span className="journey-select-line"/></button>)}</div>
          <p className="journey-board-note">{t("An annotated example, not a live engine evaluation.", "এটি ব্যাখ্যা সহ উদাহরণ; সরাসরি ইঞ্জিন বিশ্লেষণ নয়।")}</p>
        </div>
        <div className="journey-chapters">{steps.map((step, index) => <article className={"journey-chapter" + (active === index ? " is-current" : "")} data-chapter={index} key={index} ref={node => { chapters.current[index] = node; }}>
          <div className="journey-chapter-inner" data-reveal><div className="label journey-kicker"><span>0{index + 1}</span><span lang="en">{step[2]}</span></div><h3>{t(step[0], step[1])}</h3><p>{t(step[3], step[4])}</p><div className="journey-takeaway"><Check size={17}/><span>{t(step[5], step[6])}</span></div>{index === 3 && <a href={PLAY + "?mode=analysis"} className="text-link">{t("Start your own study", "নিজের বিশ্লেষণ শুরু করুন")}<ArrowUpRight size={17}/></a>}</div>
        </article>)}</div>
      </div>
    </div>
  </section>;
}

export function Workspace() {
  const { t } = usePreferences();
  const [step, setStep] = useState(0);
  const items = [
    ["Finish a game.", "একটি খেলা শেষ করুন।", "Keep playing on Chess.com or Lichess. Return to the finished game when you are ready to review.", "Chess.com অথবা Lichess-এ নিজের মতো খেলুন। বিশ্লেষণের জন্য তৈরি হলে শেষ হওয়া খেলাটিতে ফিরে আসুন।"],
    ["Open a new perspective.", "নতুন দৃষ্টিভঙ্গিতে দেখুন।", "Use the extension’s review tools to explore candidate moves, opening ideas and the reason behind a line.", "এক্সটেনশনের review tools দিয়ে বিকল্প চাল, ওপেনিংয়ের ভাবনা আর একটি লাইনের কারণ খুঁজে দেখুন।"],
    ["Bring the idea here.", "ভাবনাটিকে অনুশীলনে আনুন।", "Use the browser playground for puzzles, opening drills, PGN analysis or a game against Stockfish.", "ব্রাউজারের প্লেগ্রাউন্ডে পাজল, ওপেনিং অনুশীলন, PGN বিশ্লেষণ অথবা Stockfish-এর সঙ্গে খেলুন।"]
  ];
  return <section id="workspace" className="workspace light narrative-scene" data-scene aria-labelledby="workspace-title"><div className="wrap">
    <div className="workspace-heading" data-reveal><p className="label">{t("The extension + the playground", "এক্সটেনশন + প্লেগ্রাউন্ড")}</p><h2 id="workspace-title">{t("Your game.", "আপনার খেলা।")}<br/>{t("A bigger", "শেখার আরও বড়")} <em className="em">{t("picture.", "জগৎ।")}</em></h2><p>{t("One place to discover the extension. Another way to keep learning, right here in your browser.", "এক্সটেনশনের সবকিছু জানুন এক জায়গায়। আর এই ব্রাউজারেই চালিয়ে যান দাবা শেখা।")}</p></div>
    <div className="workspace-layout">
      <div className="workflow-steps" aria-label={t("Explore the study workflow", "দাবা শেখার ধাপগুলো দেখুন")}>{items.map((item, index) => <button key={index} type="button" aria-pressed={step === index} onClick={() => setStep(index)}><span className="mono workflow-number">0{index + 1}</span><span><strong>{t(item[0], item[1])}</strong><span>{t(item[2], item[3])}</span></span><ArrowUpRight size={20}/></button>)}</div>
      <div className="workspace-visual" data-step={step}>
        <div className="browser-study"><div className="browser-study-bar"><span><i/><i/><i/></span><p><Globe size={12}/>{step === 2 ? "rookaxis / playground" : "chess.com · lichess.org"}</p><span>↗</span></div><div className="browser-study-board"><Board fen={positions[step === 0 ? 0 : step === 1 ? 2 : 3].fen} last={positions[step === 0 ? 0 : step === 1 ? 2 : 3].last} coordinates={false} theme="sage" label={t("Illustrative study board", "উদাহরণ হিসেবে দেখানো বোর্ড")}/></div><div className="browser-study-bottom label"><span>{t("The board you know", "আপনার পরিচিত বোর্ড")}</span><span>→</span></div></div>
        <div className="study-layer"><div className="study-layer-head label"><span>R /</span><span>Rookaxis</span><span>0{step + 1}</span></div><div className="study-layer-line" key={step}><span className="label">{t(["A moment to revisit", "A line to understand", "An idea to practise"][step], ["ফিরে দেখার মুহূর্ত", "বুঝে নেওয়ার চাল", "অনুশীলনের ভাবনা"][step])}</span><strong lang="en">{["Nxe5", "Bxf7+", "Nd5#"][step]}</strong><p>{t(["A queen is hanging. What else is happening?", "A check. A forced reply. A new possibility.", "Now find the same pattern in a new position."][step], ["মন্ত্রী অরক্ষিত। আর কী ঘটছে বোর্ডে?", "একটি কিস্তি। বাধ্যতামূলক উত্তর। নতুন সম্ভাবনা।", "এবার নতুন অবস্থানে একই কৌশল খুঁজুন।"][step])}</p></div><div className="study-layer-route"><span>e5</span><ChevronRight size={14}/><span>f7</span><ChevronRight size={14}/><span>d5</span></div></div>
        <p className="workspace-visual-note label">{t("An authored workflow illustration", "কাজের ধাপ বোঝানোর জন্য তৈরি চিত্র")}</p>
      </div>
    </div>
    <div className="workspace-foot"><p>{t("Study after the game. Keep live play fair.", "খেলা শেষে শিখুন। চলতি খেলায় ন্যায্যতা রাখুন।")}</p><a href="#install" className="text-link">{t("Get the extension", "এক্সটেনশন নিন")}<ArrowUpRight size={17}/></a></div>
  </div></section>;
}

export function StudyPrinciples() {
  const { t } = usePreferences();
  const rows = [
    ["01", "Think in your language.", "নিজের ভাষায় ভাবুন।", "English or Bangla. Switch the interface and study the idea in the words that make sense to you.", "ইংরেজি অথবা বাংলা। ইন্টারফেসের ভাষা বদলে নিজের পরিচিত শব্দে দাবার ভাবনা বুঝুন।", "EN / বাংলা"],
    ["02", "Keep a desk of your own.", "নিজের পড়ার টেবিল।", "The playground’s Stockfish analysis runs on your device. Your saved games and practice progress stay in this browser.", "প্লেগ্রাউন্ডের Stockfish বিশ্লেষণ চলে আপনার ডিভাইসেই। সংরক্ষিত খেলা আর অনুশীলনের অগ্রগতি থাকে এই ব্রাউজারে।", "LOCAL / PGN"],
    ["03", "Build a habit, one idea at a time.", "একটি ভাবনা থেকেই অভ্যাস গড়ুন।", "Twelve mating puzzles. Twenty-six opening families. A board ready for the next question.", "১২টি মাতের পাজল। ২৬টি ওপেনিং পরিবার। পরের প্রশ্নের জন্য তৈরি একটি বোর্ড।", "12 / 26 / ∞"]
  ];
  return <section id="study-your-way" className="study-principles" aria-labelledby="principles-title"><div className="wrap"><div className="principles-heading" data-reveal><p className="label">{t("Make room for the way you learn", "নিজের মতো শেখার জায়গা")}</p><h2 id="principles-title">{t("A little more", "বোর্ডের ওপাশে")}<br/><em className="em">{t("understanding.", "আরও একটু বোঝাপড়া।")}</em></h2></div><div className="principle-list">{rows.map(row => <article key={row[0]} data-reveal><span className="mono principle-number">{row[0]}</span><div><h3>{t(row[1], row[2])}</h3><p>{t(row[3], row[4])}</p></div><span className="principle-mark mono">{row[5]}</span></article>)}</div><a href={PLAY} className="principles-link">{t("Your next move starts here.", "আপনার পরের চালের শুরু এখানেই।")}<ArrowRight size={28}/></a></div></section>;
}

export function HomeMotion() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    let frame = 0;
    const scenes = [...document.querySelectorAll<HTMLElement>(".narrative-scene")];
    const hero = document.querySelector<HTMLElement>(".hero");
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        if (!preference.matches) {
          const animation = entry.target.animate([{ transform: "translateY(38px)", opacity: .45 }, { transform: "translateY(0)", opacity: 1 }], { duration: 850, easing: "cubic-bezier(.16,1,.3,1)", fill: "none" });
          animations.add(animation);animation.onfinish = () => animations.delete(animation);
        }
      }
    }, { threshold: .12 });
    document.querySelectorAll("main [data-reveal], .hero-type > *").forEach(node => observer.observe(node));
    function update() {
      frame = 0;
      if (root.current) root.current.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
      if (hero) hero.style.setProperty("--hero-scroll", preference.matches ? "0" : String(Math.min(1, scrollY / innerHeight)));
      for (const scene of scenes) {
        const box = scene.getBoundingClientRect();
        scene.style.setProperty("--scene", preference.matches ? "0" : String(Math.max(-1, Math.min(1, (innerHeight * .5 - box.top - box.height * .5) / innerHeight))));
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const change = () => { if (preference.matches) { animations.forEach(animation => animation.cancel()); animations.clear(); } update(); };
    window.addEventListener("scroll", schedule, { passive: true });window.addEventListener("resize", schedule);preference.addEventListener("change", change);update();
    return () => { observer.disconnect();cancelAnimationFrame(frame);animations.forEach(animation => animation.cancel());window.removeEventListener("scroll", schedule);window.removeEventListener("resize", schedule);preference.removeEventListener("change", change); };
  }, []);
  return <div className="home-reading-progress" ref={root} aria-hidden="true"/>;
}
