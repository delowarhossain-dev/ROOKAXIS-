"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Maximize2, Pause, Play, RotateCcw, VolumeX, X } from "lucide-react";
import { PLAY, withBasePath } from "@/lib/config";
import { Modal } from "./Common";
import { usePreferences } from "./Preferences";

type Launch = { start: number; portrait: boolean; inline: boolean; id: number };
type Playback = "loading" | "playing" | "paused" | "ended" | "blocked" | "error";
const FilmContext = createContext({ openFilm: (_start = 0, _inline = false) => {}, closeFilm: () => {}, inlineLaunch: null as Launch | null, isFilmOpen: false });
export const useFilm = () => useContext(FilmContext);
const chapters = [
  [0, "The position", "অবস্থান"],
  [3, "The sacrifice", "আত্মত্যাগ"],
  [14, "The perspective", "নতুন দৃষ্টিভঙ্গি"],
] as const;

export function FilmProvider({ children }: { children: React.ReactNode }) {
  const [launch, setLaunch] = useState<Launch | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const sequence = useRef(0);
  const openFilm = useCallback((start = 0, inline = false) => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLaunch({ start, portrait: matchMedia("(max-width: 767px)").matches, inline, id: ++sequence.current });
  }, []);
  const closeFilm = useCallback(() => {
    setLaunch(null);
    requestAnimationFrame(() => {
      const target = trigger.current?.isConnected ? trigger.current : document.querySelector<HTMLButtonElement>(".film-cover");
      target?.focus({ preventScroll: true });
    });
  }, []);
  return <FilmContext.Provider value={{ openFilm, closeFilm, inlineLaunch: launch?.inline ? launch : null, isFilmOpen: !!launch }}>
    {children}
    {launch && !launch.inline && <FilmDialog key={launch.id} launch={launch} onClose={closeFilm}/>}
  </FilmContext.Provider>;
}

function FilmDialog({ launch, onClose }: { launch: Launch; onClose: () => void }) {
  const { t } = usePreferences();
  return <Modal media title={t("A queen for a square.", "একটি ঘরের জন্য মন্ত্রী।")} onClose={onClose}>
    <FilmPlayer launch={launch}/>
  </Modal>;
}

function FilmPlayer({ launch, onClose, onExpand }: { launch: Launch; onClose?: () => void; onExpand?: (time: number) => void }) {
  const { t, bn } = usePreferences();
  const video = useRef<HTMLVideoElement>(null);
  const live = useRef(false);
  const attempt = useRef(0);
  const requestedStart = useRef(launch.start);
  const [status, setStatus] = useState<Playback>("loading");
  const [slow, setSlow] = useState(false);
  const [time, setTime] = useState(launch.start);
  const src = withBasePath(launch.portrait ? "/studio/rookaxis-portrait.mp4" : "/studio/rookaxis.mp4");
  useEffect(() => {
    const node = video.current!;
    live.current = true;
    node.muted = true;
    // Scrolling away or switching tabs pauses playback; returning never resumes it unexpectedly.
    const hide = () => { if (document.hidden) node.pause(); };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting)) node.pause();
    }, { threshold: 0 });
    observer.observe(node);
    document.addEventListener("visibilitychange", hide);
    return () => { live.current = false; attempt.current++; observer.disconnect(); document.removeEventListener("visibilitychange", hide); node.pause(); };
  }, []);
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [status]);
  async function play(start?: number) {
    const node = video.current;
    if (!node) return;
    if (start !== undefined) requestedStart.current = start;
    const request = ++attempt.current;
    setSlow(false);
    const bounds = node.getBoundingClientRect();
    if (document.hidden || bounds.bottom <= 0 || bounds.top >= innerHeight) { setStatus("paused"); return; }
    if (node.error) {
      setStatus("loading");
      node.load();
      return; // loadedmetadata restarts the requested chapter after a failed load.
    }
    if (start !== undefined && node.readyState >= 1) node.currentTime = start;
    try {
      await node.play();
    } catch (error) {
      if (!live.current || request !== attempt.current || (error as DOMException).name === "AbortError") return;
      setStatus((error as DOMException).name === "NotAllowedError" ? "blocked" : "error");
    }
  }
  function toggle() {
    const node = video.current;
    if (!node) return;
    if (status === "error" || status === "blocked") void play();
    else if (!node.paused) node.pause();
    else void play(node.ended ? 0 : undefined);
  }
  const message = status === "playing" ? t("Playing", "ভিডিও চলছে") : status === "paused" ? t("Paused — press play to continue.", "থামানো আছে — চালাতে প্লে চাপুন।") : status === "ended" ? t("One idea. A new perspective.", "একটি ভাবনা। নতুন দৃষ্টিভঙ্গি।") : status === "blocked" ? t("Your browser paused the start. Press play below.", "ব্রাউজার ভিডিও শুরু করতে দেয়নি। নিচের প্লে চাপুন।") : status === "error" ? t("The video could not load. Retry or open the file.", "ভিডিও লোড হয়নি। আবার চেষ্টা করুন অথবা ফাইলটি খুলুন।") : slow ? t("Taking longer than usual. Try play again or open the file.", "লোড হতে সময় লাগছে। আবার প্লে চাপুন অথবা ফাইলটি খুলুন।") : t("Loading the film…", "ভিডিও লোড হচ্ছে…");
  const action = status === "playing" ? t("Pause", "থামান") : status === "ended" ? t("Replay", "আবার দেখুন") : status === "error" ? t("Retry video", "আবার চেষ্টা করুন") : t("Play film", "ভিডিও চালান");
  return <div className={"film-player" + (launch.inline ? " is-inline" : "")} data-playback={status}>
    <div className={"film-screen" + (launch.portrait ? " is-portrait" : "")}>
      <video ref={video} controls muted playsInline preload="auto" src={src}
        poster={withBasePath(launch.portrait ? "/studio/film-portrait.webp" : "/studio/film-landscape.webp")}
        onLoadedMetadata={() => void play(requestedStart.current)} onError={() => setStatus("error")}
        onPlaying={() => { setStatus("playing"); setSlow(false); }} onWaiting={() => setStatus("loading")}
        onPause={() => setStatus(current => current === "playing" || current === "loading" ? "paused" : current)}
        onEnded={() => setStatus("ended")} onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
        aria-label={t("Rookaxis: a 22 second chess study", "রুকঅ্যাক্সিস: ২২ সেকেন্ডের দাবার গল্প")}>
        <track kind="captions" label="English" srcLang="en" src={withBasePath("/studio/film-en.vtt")} default={!bn}/>
        <track kind="captions" label="বাংলা" srcLang="bn" src={withBasePath("/studio/film-bn.vtt")} default={bn}/>
        {t("Your browser does not support this video.", "আপনার ব্রাউজারে এই ভিডিওটি চালানো যাচ্ছে না।")}
      </video>
      {status === "loading" && <span className="film-loading label" aria-hidden="true"><i/>{t("Loading film", "লোড হচ্ছে")}</span>}
    </div>
    <div className="film-transport">
      <button type="button" className="film-play-toggle" onClick={toggle}>{status === "playing" ? <Pause size={17}/> : status === "ended" || status === "error" ? <RotateCcw size={17}/> : <Play size={17}/>}<span>{action}</span></button>
      <span className="film-time mono" aria-label={t("Elapsed time", "অতিবাহিত সময়")}>00:{String(Math.floor(time)).padStart(2, "0")} / 00:22</span>
      <div className="film-window-actions">{onExpand && <button type="button" onClick={() => onExpand(video.current?.currentTime ?? time)} aria-label={t("Open cinema view", "বড় পর্দায় দেখুন")}><Maximize2 size={17}/></button>}{onClose && <button type="button" onClick={onClose} aria-label={t("Back to film cover", "ভিডিওর প্রচ্ছদে ফিরুন")}><X size={18}/></button>}</div>
    </div>
    <p className="film-status" role="status">{message}{(status === "error" || slow) && <> <a href={src} target="_blank" rel="noreferrer">{t("Open video", "ভিডিও খুলুন")} ↗</a></>}</p>
    <div className="film-player-foot">
      <p><VolumeX size={14}/>{t("Starts muted. Sound & captions in player controls.", "শুরুতে নিঃশব্দ। প্লেয়ারে শব্দ ও ক্যাপশন চালু করুন।")}</p>
      {!launch.inline && <div className="film-seek" aria-label={t("Film chapters", "ভিডিওর অধ্যায়")}>
        {chapters.map(([time, en, local]) => <button key={time} type="button" onClick={() => void play(time)}><span className="mono">00:{String(time).padStart(2, "0")}</span>{t(en, local)}</button>)}
      </div>}
    </div>
  </div>;
}

export default function FilmPanel() {
  const { t } = usePreferences();
  const { openFilm, closeFilm, inlineLaunch } = useFilm();
  return <section id="film" className="film-section" aria-labelledby="film-heading">
    <div className="wrap">
      <div className="film-heading-row">
        <div className="label film-index"><span>01 /</span>{t("A short chess study", "দাবার ছোট্ট গল্প")}</div>
        <span className="label film-duration">22 {t("seconds", "সেকেন্ড")} <span aria-hidden="true">↗</span></span>
      </div>
      <div className="film-intro">
        <h2 id="film-heading">{t("A queen for", "একটি ঘরের জন্য")} <em className="em">{t("a square.", "মন্ত্রী।")}</em></h2>
        <p>{t("A sacrifice. One forced reply. A different way to see the board.", "একটি আত্মত্যাগ। বাধ্যতামূলক এক চাল। বোর্ডকে দেখার নতুন দৃষ্টিভঙ্গি।")}</p>
      </div>
      {inlineLaunch ? <FilmPlayer key={inlineLaunch.id} launch={inlineLaunch} onClose={closeFilm} onExpand={time => openFilm(time)}/> : <button type="button" className="film-cover" onClick={() => openFilm(0, true)} aria-label={t("Watch A queen for a square, 22 seconds", "একটি ঘরের জন্য মন্ত্রী: ২২ সেকেন্ডের ভিডিও দেখুন")}>
        <picture>
          <source media="(max-width: 767px)" srcSet={withBasePath("/studio/film-portrait.webp")}/>
          <img src={withBasePath("/studio/film-landscape.webp")} width="1600" height="900" loading="lazy" alt=""/>
        </picture>
        <span className="film-cover-shade"/>
        <span className="film-cover-top label"><span>{t("The Rookaxis film", "রুকঅ্যাক্সিস ফিল্ম")}</span><span>00:22</span></span>
        <span className="film-cover-play"><Play size={24} fill="currentColor" strokeWidth={1}/><span>{t("Watch film", "ভিডিও দেখুন")}</span></span>
        <span className="film-cover-bottom label"><span>{t("White to move. Mate in two.", "সাদার চাল। দুই চালে কিস্তিমাত।")}</span><ArrowUpRight size={20}/></span>
      </button>}
      <div className="film-chapters" aria-label={t("Start from a chapter", "অধ্যায় থেকে শুরু করুন")}>
        {chapters.map(([time, en, local], index) => <button key={time} type="button" onClick={() => openFilm(time, true)}>
          <span className="film-chapter-index mono">0{index + 1}</span><span>{t(en, local)}</span><span className="mono film-chapter-time">00:{String(time).padStart(2, "0")}</span><ArrowUpRight size={15}/>
        </button>)}
      </div>
      <div className="film-play-board"><div><span className="label">STUDIO / 01</span><p>{t("The board in the film is yours to play.","ভিডিওর বোর্ডে এবার আপনার চাল।")}</p></div><a href={PLAY+"?board=studio"}>{t("Play the 3D board","৩ডি বোর্ডে খেলুন")}<ArrowUpRight size={19}/></a><a href={PLAY+"?mode=puzzles&n=1&board=studio"}>{t("Solve the film position","ভিডিওর পজিশন সমাধান করুন")}<ArrowUpRight size={17}/></a></div>
    </div>
  </section>;
}
