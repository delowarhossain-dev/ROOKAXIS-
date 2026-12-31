"use client";
import { ArrowDown, ArrowLeft, ArrowRight, Play } from "lucide-react";
import { useCallback, useState } from "react";
import { RELEASE, withBasePath } from "@/lib/config";
import { filmClock, filmFiles, films } from "@/lib/films";
import type { AtelierPiece } from "@/lib/atelier";
import { DownloadButton } from "./Common";
import { usePreferences } from "./Preferences";
import { useFilm } from "./FilmExperience";
import Atelier from "./Atelier";

const pieces: [AtelierPiece, string, string][] = [["knight", "Knight", "ঘোড়া"], ["king", "King", "রাজা"], ["rook", "Rook", "নৌকা"]];

export default function Hero() {
  const { t, cue, bn } = usePreferences();
  const { openFilm, isFilmOpen, selected, ready } = useFilm();
  const [index, setIndex] = useState(0);
  const next = useCallback((direction: number) => {
    cue("switch");
    setIndex(current => (current + direction + pieces.length) % pieces.length);
  }, [cue]);
  const fallback = useCallback(() => next(1), [next]);
  const [name, english, local] = pieces[index];
  return <section id="overview" className="hero">
    <div className="hero-grain" aria-hidden="true"/>
    <div className="wrap hero-wrap">
      <div className="hero-view">
        <div className="hero-type">
          <div className="hero-eyebrow label"><span className="signal" aria-hidden="true"/>
            <span>{t("A clearer view of chess", "দাবাকে দেখুন নতুন চোখে")}</span><span className="hairline"/><span>v{RELEASE.version}</span>
          </div>
          <h1 aria-label={t("See the next move.", "পরের চাল দেখুন।")}>
            <span className="type-line">{t("See the", "পরের চাল")}</span>
            <span className="type-line">{bn ? "" : "next "}<em className="em">{t("move", "দেখুন")}<i>{t(".", "।")}</i></em></span>
          </h1>
          <p>{t("Review games, explore openings and sharpen your tactics on Chess.com and Lichess. All in one browser extension.", "Chess.com ও Lichess-এ খেলা বিশ্লেষণ করুন, ওপেনিং শিখুন আর কৌশল ঝালিয়ে নিন এক এক্সটেনশনেই।")}</p>
          <div className="hero-actions">
            <DownloadButton/>
            <a href="#features" className="hero-tour-link">{t("Explore the extension", "এক্সটেনশন ঘুরে দেখুন")}<ArrowDown size={15}/></a>
          </div>
          <button className="hero-film-preview" type="button" disabled={!ready} onClick={() => openFilm()}>
            <span className="hero-film-still"><img src={withBasePath(filmFiles(selected, false).poster)} alt="" width="1600" height="900"/><span><Play size={13} fill="currentColor"/></span></span>
            <span className="hero-film-copy"><span>{t(...films[selected].title)}</span><span className="label">{t("Watch film", "ভিডিও দেখুন")}<i/>{filmClock(films[selected].seconds)}</span></span>
          </button>
        </div>
        <div className="art-stage">
          <div className="studio-haze" aria-hidden="true"/>
          <div className="studio-heading label" aria-hidden="true"><span>{t("The study", "ঘুঁটির পাঠ")}</span><span>R / 001</span></div>
          <Atelier piece={name} label={english} paused={isFilmOpen} onFallback={fallback}/>
          <div className="studio-caption label" aria-hidden="true"><span>{t("Form. Foresight. Possibility.", "গড়ন। দূরদৃষ্টি। সম্ভাবনা।")}</span><span>↗</span></div>
        </div>
      </div>
      <div className="hero-track">
        <a href="#film" className="scroll-link label"><ArrowDown size={15}/><span>{t("A different perspective", "অন্য এক দৃষ্টিভঙ্গি")}</span></a>
        <div className="piece-controls">
          <div className="piece-name label" aria-live="polite"><span>0{index + 1}</span><i/><span>{t(english, local)}</span></div>
          <div className="slide-buttons"><button className="circle" type="button" aria-label={t("Previous piece", "আগের ঘুঁটি")} onClick={() => next(-1)}><ArrowLeft size={18}/></button>
            <button className="circle" type="button" aria-label={t("Next piece", "পরের ঘুঁটি")} onClick={() => next(1)}><ArrowRight size={18}/></button></div>
        </div>
      </div>
    </div>
  </section>;
}
