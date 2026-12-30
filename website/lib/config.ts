import release from "@/public/downloads/package-meta.json";

export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").trim().replace(/\/+$/, "");
export function withBasePath(path: string) {
  return /^(?:https?:)?\/\//i.test(path) ? path : BASE_PATH + (path.startsWith("/") ? path : "/" + path);
}

export const REPO = "https://github.com/" + (process.env.NEXT_PUBLIC_GITHUB_REPO || "delowarhossain-dev/ROOKAXIS-");
export const RELEASE = release;
export const RELEASE_PAGE = REPO + "/releases/tag/v" + release.version;
export const DOWNLOAD_URL = REPO + "/releases/download/v" + release.version + "/" + release.zipFileName;
export const ENGINE_URL = withBasePath("/engine/stockfish-19-lite-single.js");
export const ENGINE_SOURCE = "https://github.com/nmrugg/stockfish.js/tree/v19.0.2";
export const PLAY = withBasePath("/play/");
export const ROOMS_URL = (process.env.NEXT_PUBLIC_ROOMS_URL || "").trim();
