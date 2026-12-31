"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Film, X } from "lucide-react";
import { compositor, type Look } from "@/lib/film-art";
import type { Reel } from "@/lib/game-film";
import type { createReplayStage } from "@/lib/replay-stage";
import type { formatFor } from "@/lib/film-export";
import { usePreferences } from "../Preferences";

type Format = Awaited<ReturnType<typeof formatFor>>;
type Output = { href: string; size: string; ext: string };
type Props = {
  reel: Reel;
  look: Look;
  studio?: Awaited<ReturnType<typeof createReplayStage>>;
  speed: number;
  portrait: boolean;
  busy: boolean;
  pause: () => void;
  setBusy: (value: boolean) => void;
  fallback: () => void;
};

export default function FilmDownload({ reel, look, studio, speed, portrait, busy, pause, setBusy, fallback }: Props) {
  const { t, sound } = usePreferences();
  const [open, show] = useState(false);
  const [format, setFormat] = useState<Format | null>(null);
  const [progress, update] = useState(0);
  const [file, save] = useState<Output>();
  const [failed, failure] = useState(false);
  const [full, fullHD] = useState(false);
  const job = useRef<AbortController | null>(null);
  const [width, height] = portrait ? [960, 1200] : full ? [1920, 1080] : [1280, 720];
  const long = reel.duration / speed > 90;

  useEffect(() => {
    if (!open || long) return;
    let active = true;
    setFormat(null);
    void import("@/lib/film-export")
      .then(module => module.formatFor(width, height, sound))
      .catch(() => undefined)
      .then(value => { if (active) setFormat(value); });
    return () => { active = false; };
  }, [open, width, height, long, sound]);

  // Never leave a download pointing at an earlier version, especially after
  // someone has switched names off or trimmed a private part of the game.
  useEffect(() => {
    save(undefined);
    failure(false);
    return () => { job.current?.abort(); };
  }, [reel, look, studio, width, height, speed, sound]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.href); }, [file]);

  async function render() {
    if (job.current || !format || long) return;
    const controller = new AbortController();
    job.current = controller;
    pause();
    setBusy(true);
    failure(false);
    update(0);
    const canvas = document.createElement("canvas");
    try {
      canvas.width = width;
      canvas.height = height;
      const { encodeFilm } = await import("@/lib/film-export");
      const paint = compositor(canvas, studio, () => {
        // Don't deliver a film that switches from 3D to 2D half way through.
        controller.abort();
        fallback();
      });
      const blob = await encodeFilm({ canvas, paint, reel, look, speed, sound, controller, progress: update, format });
      if (!controller.signal.aborted) save({
        href: URL.createObjectURL(blob), size: (blob.size / 1_000_000).toFixed(1), ext: format.ext
      });
    } catch {
      if (!controller.signal.aborted) failure(true);
    } finally {
      job.current = null;
      canvas.width = canvas.height = 1;
      setBusy(false);
    }
  }

  if (!open) return <button type="button" className="desk-button highlight"
    onClick={() => { pause(); show(true); }}><Film size={17}/>{t("Export video", "ভিডিও তৈরি করুন")}</button>;

  return <div className="film-render">
    <div className="cut-row">
      <strong>{t("Export video", "ভিডিও তৈরি করুন")}</strong>
      <button type="button" className="cut-text" disabled={busy} onClick={() => show(false)}>
        {t("Hide", "লুকান")}<X size={14}/>
      </button>
    </div>
    {long ? <p role="status">{t("Trim the clip or raise the speed to fit 90 seconds. Playback has no time limit.",
      "ভিডিও ৯০ সেকেন্ডের মধ্যে রাখতে অংশ ছোট করুন বা গতি বাড়ান। পুরো খেলা দেখতে সময়ের সীমা নেই।")}</p> : <>
      <div className="cut-row">
        {portrait ? <span lang="en">960 × 1200</span> :
          <select disabled={busy} aria-label={t("Video resolution", "ভিডিও রেজোলিউশন")} value={Number(full)} onChange={e => fullHD(!!+e.target.value)}>
            <option value="0">1280 × 720</option>
            <option value="1">1920 × 1080</option>
          </select>}
        {format && <span lang="en">{format.ext.toUpperCase()} · 30 fps</span>}
      </div>
      {format === undefined ? <p role="status">{t(
        "This browser can play the film but lacks a compatible encoder. Try desktop Chrome or turn off sound.",
        "এই ব্রাউজারে ভিডিও দেখা যাবে, তবে বানানোর এনকোডার নেই। ডেস্কটপ Chrome ব্যবহার করুন বা সাউন্ড বন্ধ করুন।")}</p> :
      format === null ? <p role="status">{t("Checking video support…", "ভিডিও সমর্থন যাচাই হচ্ছে…")}</p> :
      busy ? <div className="cut-progress">
        <progress value={progress} max={100} aria-label={t("Video progress", "ভিডিও তৈরির অগ্রগতি")}/>
        <div className="cut-row">
          <span role="status">{t("Rendering", "তৈরি হচ্ছে")} {progress}%</span>
          <button type="button" className="cut-text" onClick={() => job.current?.abort()}>{t("Cancel export", "বাতিল করুন")}</button>
        </div>
      </div> : file ? <a className="desk-button highlight" href={file.href} download={"rookaxis-" +
        (reel.question ? "puzzle-" + reel.question.seconds + "s-" : "") + reel.shots[0].ply + "-" + reel.shots.at(-1)!.ply + "." + file.ext}>
        <Download size={17}/>{t("Download", "ডাউনলোড")} {file.ext.toUpperCase()} · {file.size} MB
      </a> : <>
        <p>{sound ? t("Stereo sound included.", "স্টেরিও সাউন্ড চালু।") : t("Muted. Turn on the speaker for sound.", "নীরব ভিডিও। সাউন্ডের জন্য স্পিকার চালু করুন।")}</p>
        <button type="button" onClick={render} className="desk-button highlight">
          <Film size={17}/>{t("Render", "তৈরি করুন")} {format.ext.toUpperCase()}
        </button>
      </>}
      {failed && <p role="alert">{t("Encoding stopped. Try a shorter clip or 2D.", "ভিডিও তৈরি থেমে গেছে। ছোট অংশ বা ২ডি দিয়ে চেষ্টা করুন।")}</p>}
    </>}
  </div>;
}
