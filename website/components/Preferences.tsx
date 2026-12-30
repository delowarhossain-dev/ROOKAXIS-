"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { type Cue, enableSound, playCue, silence } from "@/lib/audio";

type PreferencesValue = {
  bn: boolean;
  setBn: (value:boolean) => void;
  sound: boolean;
  toggleSound: () => void;
  cue: (kind:Cue) => void;
  t: (en:string, bn:string) => string;
};
const Prefs = createContext<PreferencesValue | null>(null);

export function usePreferences() {
  const state = useContext(Prefs);
  if (!state) throw Error("Preferences must wrap this component.");
  return state;
}

export function Preferences({children}:{children:React.ReactNode}) {
  const [bn, changeLanguage] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const audible = useRef(false);
  useEffect(() => {
    try { changeLanguage(localStorage.getItem("rookaxis.lang") === "bn"); } catch {}
    try {
      if (sessionStorage.getItem("rookaxis.audio") === "yes") {
        audible.current = true;
        setSound(true);
      }
    } catch {}
  }, []);
  useEffect(() => { document.documentElement.lang = bn ? "bn" : "en"; }, [bn]);
  const setBn = useCallback((value:boolean) => {
    changeLanguage(value);
    try { localStorage.setItem("rookaxis.lang", value ? "bn" : "en"); } catch {}
  }, []);
  // Remember opt-in for this tab. A fresh page needs a gesture before it can make sound.
  useEffect(() => {
    if (!sound) return;
    const unlock = () => {
      void enableSound().then(ok => {
        if (!ok && audible.current) {
          audible.current = false;
          setSound(false);
          setSoundError(true);
        }
      });
    };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("keydown", unlock, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [sound]);
  const cue = useCallback((kind:Cue) => { if(audible.current) playCue(kind); }, []);
  const toggleSound = useCallback(async () => {
    if (sound) {
      audible.current = false;
      silence(); setSound(false);
      try { sessionStorage.removeItem("rookaxis.audio"); } catch {}
      return;
    }
    const ready = await enableSound();
    audible.current = ready;
    setSound(ready);
    if (ready) try { sessionStorage.setItem("rookaxis.audio","yes"); } catch {}
    setSoundError(!ready);
    if (ready) playCue("success");
  }, [sound]);
  const t = useCallback((english:string, bangla:string) => bn ? bangla : english, [bn]);
  useEffect(() => {
    if (!soundError) return;
    const id = window.setTimeout(() => setSoundError(false), 4000);
    return () => window.clearTimeout(id);
  }, [soundError]);
  const value = useMemo(() => ({ bn, setBn, sound, toggleSound, cue, t }), [bn,setBn,sound,toggleSound,cue,t]);
  return (
    <Prefs.Provider value={value}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      {soundError && <div role="alert" className="toast">{t("Audio is unavailable in this browser.", "এই ব্রাউজারে সাউন্ড চালু করা যাচ্ছে না।")}</div>}
    </Prefs.Provider>
  );
}
