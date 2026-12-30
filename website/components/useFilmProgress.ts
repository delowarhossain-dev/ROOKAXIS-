"use client";

import { useSyncExternalStore } from "react";
import { deskKey, readStore, writeStore } from "@/lib/device-store";
import { filmOrder, type FilmId } from "@/lib/films";

const key = "filmLessons";
const changed = "rookaxis:film-solved";

function readSolved() {
  const raw = readStore<unknown>(key, []);
  return filmOrder.filter(id => Array.isArray(raw) && raw.includes(id));
}

export function markSolved(id: FilmId) {
  const saved = readSolved();
  if (saved.includes(id)) return true;
  if (!writeStore(key, [...saved, id])) return false;
  window.dispatchEvent(new Event(changed));
  return true;
}

function subscribe(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === null || event.key === deskKey(key)) update();
  }
  window.addEventListener(changed, update);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", sync);
  };
}

// A primitive snapshot remains stable across reads, including on a blocked store.
const snapshot = () => readSolved().join(",");
export function useFilmProgress() {
  const ids = useSyncExternalStore(subscribe, snapshot, () => "").split(",");
  return filmOrder.filter(id => ids.includes(id));
}
