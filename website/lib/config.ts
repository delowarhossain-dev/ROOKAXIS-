// Pure isomorphic configuration & GitHub Pages basePath helpers (safe in both Server and Client Components)

export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").trim().replace(/\/+$/, "");

export function withBasePath(assetPath: string): string {
  if (!assetPath) return BASE_PATH || "/";
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const clean = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
  return `${BASE_PATH}${clean}`;
}

export const GITHUB_REPO = process.env.NEXT_PUBLIC_GITHUB_REPO || "delowarhossain-dev/ROOKAXIS-";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const GITHUB_LATEST_RELEASE_URL = `${GITHUB_REPO_URL}/releases/latest`;
export const GITHUB_LATEST_ZIP_URL = `${GITHUB_REPO_URL}/releases/latest/download/rookaxis-extension.zip`;
export const GITHUB_LATEST_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_ACTIONS_URL = `${GITHUB_REPO_URL}/actions`;

export const DOWNLOAD_URL = withBasePath("/downloads/rookaxis-extension.zip");
export const META_URL = withBasePath("/downloads/package-meta.json");
export const VERSION = "4.3.1";
export const ZIP_SIZE_MB = "44.96 MB";
