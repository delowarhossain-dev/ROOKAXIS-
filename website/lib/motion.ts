"use client";

import { useEffect, useState } from "react";

export {
  BASE_PATH,
  withBasePath,
  GITHUB_REPO,
  GITHUB_REPO_URL,
  GITHUB_RELEASES_URL,
  GITHUB_LATEST_RELEASE_URL,
  GITHUB_LATEST_ZIP_URL,
  GITHUB_LATEST_API_URL,
  GITHUB_ACTIONS_URL,
  DOWNLOAD_URL,
  META_URL,
  VERSION,
  ZIP_SIZE_MB
} from "./config";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}
