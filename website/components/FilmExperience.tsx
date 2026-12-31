"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, ArrowUpRight, Captions, Check, Maximize2, Pause, Play, Puzzle, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { PLAY, withBasePath } from "@/lib/config";
import { chapterAt, filmClock, filmFiles, filmOrder, films, filmStudy, linkedFilm, nextUnsolved, type FilmId } from "@/lib/films";
import { Modal } from "./Common";
import { usePreferences } from "./Preferences";
import { useFilmProgress } from "./useFilmProgress";

type Launch = {
  id: number;
  start: number;
  portrait: boolean;
  inline: boolean;
  muted: boolean;
  captions: string;
  paused: boolean;
  attempted: boolean;
};
type Playback = "loading" | "playing" | "paused" | "ended" | "blocked" | "error";
type PlaybackPreferences = Pick<Launch, "muted" | "captions" | "paused" | "attempted">;
const FilmContext = createContext({
  ready: false,
  selected: filmOrder[0] as FilmId,
  interactive: false,
  setInteractive: (_enabled: boolean) => {},
  selectFilm: (_id: FilmId) => {},
  openFilm: (_start = 0, _inline = false, _settings?: PlaybackPreferences) => {},
  closeFilm: () => {},
  inlineLaunch: null as Launch | null,
  isFilmOpen: false
});
export const useFilm = () => useContext(FilmContext);

export function FilmProvider({ children }: { children: React.ReactNode }) {
  const { bn } = usePreferences();
  // The static HTML doesn't know the query string. Don't let a tap on
  // the default film's chapter carry its timestamp into a linked film.
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<FilmId>(filmOrder[0]);
  const [interactive, changeInteractive] = useState(false);
  const [launch, setLaunch] = useState<Launch | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const sequence = useRef(0);

  useEffect(() => {
    const sync = () => {
      setSelected(linkedFilm(location.search));
      changeInteractive(new URLSearchParams(location.search).get("solve") === "1");
      setLaunch(null);
      setReady(true);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const setInteractive = useCallback((enabled: boolean) => {
    changeInteractive(enabled);
    const url = new URL(location.href);
    if (enabled) url.searchParams.set("solve", "1");
    else url.searchParams.delete("solve");
    history.replaceState(history.state, "", url);
  }, []);
  const selectFilm = useCallback((id: FilmId) => {
    if (id === selected) return;
    setSelected(id);
    setLaunch(null);
    const url = new URL(location.href);
    url.searchParams.set("film", id);
    url.hash = "film";
    history.replaceState(history.state, "", url);
  }, [selected]);

  const openFilm = useCallback((start = 0, inline = false, settings?: PlaybackPreferences) => {
    if (!settings) trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLaunch({
      start, portrait: matchMedia("(max-width: 767px)").matches, inline, id: ++sequence.current,
      muted: settings?.muted ?? true, paused: settings?.paused ?? false, attempted: settings?.attempted ?? false,
      captions: settings?.captions ?? (bn ? "bn" : "")
    });
  }, [bn]);
  const closeFilm = useCallback(() => {
    setLaunch(null);
    requestAnimationFrame(() => {
      const target = trigger.current?.isConnected ? trigger.current : document.querySelector<HTMLButtonElement>(".film-cover");
      target?.focus({ preventScroll: true });
    });
  }, []);

  return <FilmContext.Provider value={{ ready, selected, selectFilm, interactive, setInteractive, openFilm, closeFilm, inlineLaunch: launch?.inline ? launch : null, isFilmOpen: !!launch }}>
    {children}
    {launch && !launch.inline && <FilmDialog key={launch.id} launch={launch}/>}
  </FilmContext.Provider>;
}

function FilmDialog({ launch }: { launch: Launch }) {
  const { t } = usePreferences();
  const { selected, closeFilm } = useFilm();
  return <Modal media title={t(...films[selected].title)} onClose={closeFilm}>
    <FilmPlayer launch={launch}/>
  </Modal>;
}

function Chapters({ time, seek }: { time?: number; seek: (at: number) => void }) {
  const { t } = usePreferences();
  const { selected, ready } = useFilm();
  const film = films[selected];
  const active = time === undefined ? undefined : chapterAt(film, time);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const item = row?.querySelector("button[aria-current]");
    if (!row || !item) return;
    // Keep the current chapter visible without pulling the page away from the picture.
    const clip = row.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    if (rect.left < clip.left || rect.right > clip.right) {
      row.scrollLeft += rect.left - clip.left - (clip.width - rect.width) / 2;
    }
  }, [active, t]);
  return <div ref={strip} className="film-chapters" role="group" aria-label={t("Film chapters", "ভিডিওর অধ্যায়")}>
    {film.chapters.map(chapter => <button key={selected + chapter.at} type="button" disabled={!ready} onClick={() => seek(chapter.at)}
      aria-current={active === chapter ? "time" : undefined}>
      <span className="mono">{filmClock(chapter.at)}</span>{t(...chapter.label)}
    </button>)}
  </div>;
}

function StudySwitch({ tryNow }: { tryNow?: () => void }) {
  const { ready, selected, interactive, setInteractive } = useFilm();
  const { t } = usePreferences();
  const stamp = filmClock(films[selected].decision);
  return <div className="film-study-strip">
    <button type="button" role="switch" disabled={!ready} aria-checked={interactive} onClick={() => setInteractive(!interactive)}>
      <i aria-hidden="true"/>{t("Pause and solve", "থামিয়ে সমাধান করুন")}
    </button>
    {tryNow ? <button type="button" className="try-position" onClick={tryNow}><Puzzle size={15}/>{t("Try the position", "চাল দিন")}</button>
      : <span><span className="mono">{stamp}</span> <span>{t("Play before the reveal", "উত্তর দেখার আগে নিজেই খেলুন")}</span></span>}
  </div>;
}

// Keep the film mounted even if the optional study chunk is slow or unavailable.
function FilmBreak({ time, resume }: { time: number; resume: () => void }) {
  const { selected } = useFilm();
  const { t } = usePreferences();
  const [Board, setBoard] = useState<typeof import("./FilmPuzzle").default | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (failed) return;
    let live = true;
    import("./FilmPuzzle").then(module => {
      if (live) setBoard(() => module.default);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [failed]);
  if (Board) return <Board id={selected} time={time} resume={resume}/>;
  return <div className="film-break-loading">
    <p role="status">{failed ? t("The board could not load.", "বোর্ড লোড হয়নি।") : t("Preparing the board…", "বোর্ড প্রস্তুত হচ্ছে…")}</p>
    {failed && <button type="button" onClick={() => setFailed(false)}>{t("Retry board", "আবার চেষ্টা করুন")}</button>}
    <button type="button" onClick={resume}>{t("Continue film", "ভিডিও চালান")}</button>
  </div>;
}

function FilmPlayer({ launch }: { launch: Launch }) {
  const { t } = usePreferences();
  const { selected, closeFilm, openFilm, interactive } = useFilm();
  const film = films[selected];
  const files = filmFiles(selected, launch.portrait);
  const src = withBasePath(files.movie);
  const video = useRef<HTMLVideoElement>(null);
  const live = useRef(false);
  const attempt = useRef(0);
  const requestedStart = useRef(launch.start);
  const shouldStart = useRef(!launch.paused);
  const attempted = useRef(launch.attempted);
  const [solving, setSolving] = useState(false);
  const [status, setStatus] = useState<Playback>("loading");
  const [slow, setSlow] = useState(false);
  const [time, setTime] = useState(launch.start);
  const [muted, setMuted] = useState(launch.muted);
  const [captions, setCaptions] = useState(launch.captions);
  const preferredTrack = useRef(launch.captions);
  const active = chapterAt(film, time);

  function chooseCaptions(code: string) {
    if (!video.current) return;
    preferredTrack.current = code;
    for (const track of Array.from(video.current.textTracks)) {
      track.mode = track.language === code ? "showing" : "disabled";
    }
    setCaptions(code);
  }

  useEffect(() => {
    const node = video.current!;
    live.current = true;
    node.muted = launch.muted;
    if (launch.inline) node.focus({ preventScroll: true });
    const updateTracks = () => {
      const visible = Array.from(node.textTracks).filter(track => track.mode === "showing");
      if (visible.length > 1) {
        // A browser may also auto-select its preferred language as tracks load.
        chooseCaptions(preferredTrack.current || visible[0].language);
        return;
      }
      if (node.readyState >= 1) {
        preferredTrack.current = visible[0]?.language ?? "";
        setCaptions(preferredTrack.current);
      }
    };
    const hide = () => { if (document.hidden) node.pause(); };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting)) node.pause();
    });
    observer.observe(node);
    node.textTracks.addEventListener("change", updateTracks);
    document.addEventListener("visibilitychange", hide);
    return () => {
      live.current = false;
      attempt.current++;
      observer.disconnect();
      document.removeEventListener("visibilitychange", hide);
      node.textTracks.removeEventListener("change", updateTracks);
      node.pause();
    };
  }, [launch]);

  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => setSlow(true), 7000);
    return () => clearTimeout(timer);
  }, [status]);

  async function play(start?: number) {
    const node = video.current;
    if (!node) return;
    if (start !== undefined) requestedStart.current = start;
    const request = ++attempt.current;
    setSlow(false);
    if (node.error) {
      setStatus("loading");
      shouldStart.current = true;
      node.load();
      return;
    }
    if (start !== undefined && node.readyState >= 1) node.currentTime = start;
    const bounds = node.getBoundingClientRect();
    if (document.hidden || bounds.bottom <= 0 || bounds.top >= innerHeight) {
      setStatus("paused");
      return;
    }
    try {
      await node.play();
    } catch (error) {
      if (!live.current || request !== attempt.current || (error as DOMException).name === "AbortError") return;
      setStatus((error as DOMException).name === "NotAllowedError" ? "blocked" : "error");
    }
  }
  function ready() {
    const node = video.current;
    if (!node) return;
    // Preserve choices made while the movie downloaded or was being retried.
    chooseCaptions(preferredTrack.current);
    node.currentTime = requestedStart.current;
    if (!shouldStart.current) { setStatus("paused"); return; }
    // A cached movie can become ready before the parent dialog is laid out.
    if (node.closest("dialog:not([open])")) {
      requestAnimationFrame(() => { if (node === video.current && shouldStart.current) void play(); });
    } else void play();
  }
  function toggle() {
    const node = video.current;
    if (!node) return;
    if (node.error || node.paused) void play(node.ended ? 0 : undefined);
    else node.pause();
  }
  function toggleSound() {
    const node = video.current!;
    if (!node.muted && node.volume > 0) node.muted = true;
    else {
      if (node.volume === 0) node.volume = 1;
      node.muted = false;
    }
    setMuted(node.muted || node.volume === 0);
  }
  function takeOver(automatic: boolean) {
    const node = video.current;
    if (!node || node.error || node.readyState < 1 || solving) return;
    attempted.current = true;
    attempt.current++;
    node.pause();
    if (document.fullscreenElement === node) void document.exitFullscreen().catch(() => {});
    if (document.pictureInPictureElement === node) void document.exitPictureInPicture().catch(() => {});
    // Native timeupdate is coarse. Rewind to the edit point, without remounting
    // the media element or losing its downloaded ranges and track selection.
    if (automatic || node.ended) node.currentTime = film.decision;
    setTime(node.currentTime);
    setStatus("paused");
    setSolving(true);
  }
  function clockTick(node: HTMLVideoElement) {
    const at = node.currentTime;
    setTime(at);
    if (solving || node.seeking) return;
    if (at < film.decision - 0.05) attempted.current = false;
    // Scrubbing or selecting a later chapter is an explicit request to skip.
    if (interactive && !attempted.current && !node.paused && at >= film.decision && at < film.reveal) takeOver(true);
  }
  function resume() {
    const node = video.current;
    if (!node) return;
    // Restore layout within the gesture so sound-on playback works on mobile.
    flushSync(() => setSolving(false));
    node.focus({ preventScroll: true });
    const rect = node.getBoundingClientRect();
    if (rect.top < 64 || rect.bottom > innerHeight) node.scrollIntoView({ block: "center", behavior: "instant" });
    void play();
  }
  function seek(at: number) {
    const node = video.current!;
    const rect = node.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) node.scrollIntoView({ block: "center", behavior: "instant" });
    void play(at);
  }
  const action = status === "playing" ? t("Pause", "থামান") : status === "ended" ? t("Replay", "আবার দেখুন")
    : status === "error" ? t("Retry video", "আবার চেষ্টা করুন") : t("Play film", "ভিডিও চালান");
  const nextCaption = captions === "en" ? "bn" : captions === "bn" ? "" : "en";
  const captionLabel = nextCaption === "en" ? t("Show English captions", "ইংরেজি ক্যাপশন দেখুন")
    : nextCaption === "bn" ? t("Show Bengali captions", "বাংলা ক্যাপশন দেখুন") : t("Hide captions", "ক্যাপশন বন্ধ করুন");
  const soundLabel = muted ? t("Turn sound on", "শব্দ চালু করুন") : t("Mute film", "শব্দ বন্ধ করুন");
  const needsHelp = status === "error" || (status === "loading" && slow);

  return <div className={"film-player" + (launch.inline ? " is-inline" : "")} data-playback={status}>
    {!solving && <StudySwitch tryNow={time >= film.decision && !needsHelp ? () => takeOver(false) : undefined}/>}
    <div className={"film-screen" + (launch.portrait ? " is-portrait" : "")} hidden={solving}>
      <video ref={video} controls muted={muted} playsInline preload="auto" src={src}
        poster={withBasePath(files.poster)} aria-label={t(...film.title)}
        onLoadedMetadata={ready} onError={() => setStatus("error")}
        onPlaying={event => {
          if (solving) { event.currentTarget.pause(); return; }
          setStatus("playing"); setSlow(false); clockTick(event.currentTarget);
        }}
        onWaiting={event => { if (!event.currentTarget.paused) setStatus("loading"); }}
        onVolumeChange={event => setMuted(event.currentTarget.muted || event.currentTarget.volume === 0)}
        onPause={() => setStatus(current => current === "playing" || current === "loading" ? "paused" : current)}
        onEnded={() => setStatus("ended")} onTimeUpdate={event => clockTick(event.currentTarget)}
        onSeeked={event => clockTick(event.currentTarget)}>
        <track kind="captions" label="English" srcLang="en" src={withBasePath(files.captions + "-en.vtt")}/>
        <track kind="captions" label="বাংলা" srcLang="bn" src={withBasePath(files.captions + "-bn.vtt")}/>
        {t("This browser cannot play the film.", "এই ব্রাউজারে ভিডিও চালানো যাচ্ছে না।")}
      </video>
      {status === "loading" && <span className="film-loading label" aria-hidden="true"><i/>{t("Loading film", "লোড হচ্ছে")}</span>}
      {status === "ended" && <a className="film-end" href={PLAY + filmStudy(selected)}>
        {t("Play this position", "এই পজিশন খেলুন")}<ArrowUpRight size={19}/>
      </a>}
    </div>
    {solving ? <FilmBreak time={time} resume={resume}/> : <>
    <div className="film-transport">
      <button type="button" className="film-play-toggle" onClick={toggle} aria-label={action}>
        {status === "playing" ? <Pause size={17}/> : status === "ended" || status === "error" ? <RotateCcw size={17}/> : <Play size={17}/>}
        <span>{action}</span>
      </button>
      <span className="film-time mono">{filmClock(time)} / {filmClock(film.seconds)}</span>
      <div className="film-window-actions">
        <button type="button" onClick={toggleSound} aria-label={soundLabel} title={soundLabel} data-on={!muted}>
          {muted ? <VolumeX size={17}/> : <Volume2 size={17}/>}<span className="film-sound-label">{muted ? t("Sound off", "শব্দ বন্ধ") : t("Sound on", "শব্দ চালু")}</span>
        </button>
        <button type="button" onClick={() => chooseCaptions(nextCaption)} aria-label={captionLabel} title={captionLabel} data-on={!!captions}>
          <Captions size={18}/>{captions && <span lang="en">{captions.toUpperCase()}</span>}
        </button>
        {launch.inline && <>
          <button type="button" onClick={() => openFilm(video.current?.currentTime ?? time, false, {
            muted, captions, paused: video.current?.paused ?? true, attempted: attempted.current
          })} aria-label={t("Open cinema view", "বড় পর্দায় দেখুন")}><Maximize2 size={17}/></button>
          <button type="button" onClick={closeFilm} aria-label={t("Back to film cover", "ভিডিওর প্রচ্ছদে ফিরুন")}><X size={18}/></button>
        </>}
      </div>
    </div>
    <div className="film-status" role="status">
      {needsHelp ? <p>{status === "error" ? t("The film could not load.", "ভিডিও লোড হয়নি।") : t("Still loading.", "লোড হতে সময় লাগছে।")} <a href={src} target="_blank" rel="noreferrer">{t("Open video", "ভিডিও খুলুন")} ↗</a></p>
        : status === "blocked" ? t("Your browser paused the start. Press play to continue.", "ব্রাউজার ভিডিও শুরু করতে দেয়নি। প্লে চাপুন।")
        : status === "ended" ? t("Film finished. The board is ready.", "ভিডিও শেষ। বোর্ড প্রস্তুত।")
        : <><span>{t(...active.label)}</span>{active.action && <a href={PLAY + "?mode=" + active.action.route}>{t(...active.action.label)} ↗</a>}</>}
    </div>
    <Chapters time={time} seek={seek}/>
    {!launch.inline && <a className="film-dialog-study" href={PLAY + filmStudy(selected)}>{t("Play this position", "এই পজিশন খেলুন")}<ArrowUpRight size={17}/></a>}
    </>}
  </div>;
}

export default function FilmPanel() {
  const { t } = usePreferences();
  const { ready, selected, selectFilm, openFilm, inlineLaunch } = useFilm();
  const solved = useFilmProgress();
  const next = nextUnsolved(selected, solved);
  const shelf = useRef<HTMLDivElement>(null);
  const film = films[selected];
  const number = filmOrder.indexOf(selected) + 1;
  const total = filmOrder.reduce((sum, id) => sum + films[id].seconds, 0);
  function watch(start = 0) {
    openFilm(start, true);
    const node = document.querySelector(".film-cover");
    if (node && (node.getBoundingClientRect().top < 0 || node.getBoundingClientRect().bottom > innerHeight)) {
      node.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }
  return <section id="film" className="film-section" aria-busy={!ready} aria-labelledby="film-heading">
    <div className="wrap">
      <div className="film-heading-row label">
        <span className="film-index"><span>01 /</span>{t("Film studies", "ভিডিওর পাঠ")}</span>
        <span>{t(filmOrder.length + " films", filmOrder.length.toLocaleString("bn-BD") + "টি ভিডিও")} · {filmClock(total)}</span>
      </div>
      <div className="film-intro">
        <h2 id="film-heading">{t("Watch.", "দেখুন।")} <em className="em">{t("Then play.", "এবার খেলুন।")}</em></h2>
        <p>{t("Choose a film and take over at the critical move. Each study opens on the same 3D board.", "একটি ভিডিও বাছুন। গল্পের সবচেয়ে গুরুত্বপূর্ণ চালটি এবার নিজেই দিন একই ৩ডি বোর্ডে।")}</p>
      </div>
      <div ref={shelf} className="film-programme" role="group" aria-label={t("Choose a film", "ভিডিও বাছুন")}>
        {filmOrder.map((id, index) => <button key={id} type="button" disabled={!ready} aria-pressed={ready && selected === id} onClick={() => selectFilm(id)}>
          <img src={withBasePath(filmFiles(id,false).still)} alt="" width="360" height="255" loading="lazy"/>
          <span className="mono film-no">{String(index + 1).padStart(2,"0")}</span>
          <strong>{t(...films[id].title)}</strong>
          <span className="mono film-length">{filmClock(films[id].seconds)}</span>
          {solved.includes(id) && <span className="film-check" role="img" aria-label={t("Solved without help","সাহায্য ছাড়াই সমাধান")}><Check size={15}/></span>}
        </button>)}
      </div>
      {solved.length > 0 && <div className="film-progress">
        <span><Check size={15}/>{t(solved.length + " of " + filmOrder.length + " solved without help",filmOrder.length.toLocaleString("bn-BD") + "টির মধ্যে " + solved.length.toLocaleString("bn-BD") + "টির সমাধান সাহায্য ছাড়া")}</span>
        {next && <button type="button" onClick={() => {
          selectFilm(next);
          const target = shelf.current?.querySelectorAll("button")[filmOrder.indexOf(next)];
          target?.focus({preventScroll:true});
          target?.scrollIntoView({block:"nearest",behavior:"instant"});
        }}>{t("Next unsolved film", "পরের অসমাধিত পাঠ")}<ArrowRight size={15}/></button>}
      </div>}
      {inlineLaunch ? <FilmPlayer key={inlineLaunch.id} launch={inlineLaunch}/> : <>
        <StudySwitch/>
        <button type="button" key={selected} disabled={!ready} className={"film-cover film-" + selected} onClick={() => watch()}
          aria-label={ready ? t("Watch", "দেখুন") + " " + t(...film.title) + ", " + filmClock(film.seconds) : t("Loading film menu", "ভিডিওর তালিকা লোড হচ্ছে")}>
          {ready && <picture>
            <source media="(max-width: 767px)" srcSet={withBasePath(filmFiles(selected, true).poster)}/>
            <img src={withBasePath(filmFiles(selected, false).poster)} width="1920" height="1080" loading="lazy" alt=""/>
          </picture>}
          {ready ? <span className="film-cover-play"><Play size={23} fill="currentColor" strokeWidth={1}/><span>{t("Watch film", "ভিডিও দেখুন")}</span></span>
            : <span className="label">{t("Loading film menu…", "ভিডিওর তালিকা লোড হচ্ছে…")}</span>}
        </button>
        <Chapters seek={watch}/>
      </>}
      <div className="film-play-board">
        <div><span className="label">{t("Study", "পাঠ")} / 0{number}</span><p>{t(...film.summary)}</p></div>
        <a href={ready ? PLAY + filmStudy(selected) : undefined}>{t("Solve the film position", "ভিডিওর পজিশন সমাধান করুন")}<ArrowUpRight size={18}/></a>
        <a href={PLAY + "?board=studio"}>{t("Play the 3D board", "৩ডি বোর্ডে খেলুন")}<ArrowUpRight size={17}/></a>
      </div>
    </div>
  </section>;
}
