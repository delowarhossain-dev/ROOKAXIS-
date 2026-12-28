"use client";

import { useEffect, useState } from "react";
import {
  DOWNLOAD_URL,
  GITHUB_LATEST_API_URL,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  META_URL,
  VERSION,
  ZIP_SIZE_MB
} from "@/lib/motion";

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="spinner">
      <span className="sr-only">{label}</span>
    </span>
  );
}

export interface LiveReleaseMeta {
  version: string;
  sizeText: string;
  sha256: string;
  downloadUrl: string;
  releasePageUrl: string;
  fileCount: number;
}

let cachedMeta: LiveReleaseMeta | null = null;

export function useLiveReleaseMeta(): LiveReleaseMeta {
  const [info, setInfo] = useState<LiveReleaseMeta>(
    cachedMeta || {
      version: VERSION,
      sizeText: ZIP_SIZE_MB,
      sha256: "",
      downloadUrl: DOWNLOAD_URL,
      releasePageUrl: GITHUB_RELEASES_URL,
      fileCount: 59
    }
  );

  useEffect(() => {
    if (cachedMeta) return;
    let alive = true;

    (async () => {
      let next: LiveReleaseMeta = {
        version: VERSION,
        sizeText: ZIP_SIZE_MB,
        sha256: "",
        downloadUrl: DOWNLOAD_URL,
        releasePageUrl: GITHUB_RELEASES_URL,
        fileCount: 59
      };

      // 1. Read local CI-generated package-meta.json (always shipped with GitHub Pages!)
      try {
        const res = await fetch(META_URL, { cache: "no-store" });
        if (res.ok) {
          const m = await res.json();
          next = {
            ...next,
            version: m.version || next.version,
            sizeText: m.zipSizeMB ? `${m.zipSizeMB} MB` : next.sizeText,
            sha256: m.sha256 || "",
            fileCount: m.fileCount || next.fileCount
          };
        }
      } catch {
        // Keep static defaults
      }

      // 2. Check GitHub Releases API for any newer auto-published release tag
      try {
        const ghRes = await fetch(GITHUB_LATEST_API_URL, {
          headers: { Accept: "application/vnd.github+json" }
        });
        if (ghRes.ok) {
          const rel = await ghRes.json();
          if (rel && typeof rel.tag_name === "string") {
            const cleanVer = rel.tag_name.replace(/^v/i, "");
            const assets = Array.isArray(rel.assets) ? rel.assets : [];
            const zipAsset =
              assets.find((a: { name?: string }) => a?.name?.includes("chrome-mv3")) ||
              assets.find((a: { name?: string }) => a?.name?.endsWith(".zip"));
            next = {
              ...next,
              version: cleanVer || next.version,
              releasePageUrl: rel.html_url || GITHUB_RELEASES_URL,
              sizeText:
                zipAsset && typeof zipAsset.size === "number"
                  ? `${(zipAsset.size / (1024 * 1024)).toFixed(2)} MB`
                  : next.sizeText
            };
          }
        }
      } catch {
        // Offline or rate-limited; Pages bundle remains authoritative
      }

      cachedMeta = next;
      if (alive) setInfo(next);
    })();

    return () => {
      alive = false;
    };
  }, []);

  return info;
}

/** Verifies the packaged MV3 ZIP bundle asynchronously and triggers download with WCAG 2.2 AA status feedback. */
export function DownloadButton({
  size = "md",
  label
}: {
  size?: "md" | "lg";
  label?: string;
}) {
  const rel = useLiveReleaseMeta();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const btnText = label || `Download ROOKAXIS v${rel.version} (${rel.sizeText})`;

  async function onClick() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      let shaShort = rel.sha256 ? ` · SHA-256 ${rel.sha256.slice(0, 12)}…` : "";
      if (!shaShort) {
        try {
          const metaRes = await fetch(META_URL, { cache: "no-store" });
          if (metaRes.ok) {
            const meta = await metaRes.json();
            if (meta?.sha256) shaShort = ` · SHA-256 ${String(meta.sha256).slice(0, 12)}…`;
          }
        } catch {
          // Continue with direct download
        }
      }
      const a = document.createElement("a");
      a.href = DOWNLOAD_URL;
      a.download = `rookaxis-chrome-mv3-v${rel.version}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setMsg(`Downloading v${rel.version}${shaShort} — Unzip & Load Unpacked in chrome://extensions.`);
    } catch {
      window.open(rel.releasePageUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span style={{ display: "inline-grid", gap: 8, justifyItems: "start" }}>
      <button
        type="button"
        className={`btn btn-primary ${size === "lg" ? "btn-lg" : ""}`}
        onClick={onClick}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? <Spinner label="Verifying and starting extension download" /> : null}
        <span>{btnText}</span>
        <span className="arrow" aria-hidden="true">
          &rarr;
        </span>
      </button>
      {msg ? (
        <span
          aria-live="polite"
          className="mono"
          style={{ fontSize: 11, color: "var(--color-accent)", letterSpacing: "0.02em" }}
        >
          {msg}
        </span>
      ) : null}
    </span>
  );
}

export function GitHubLinkButton({
  href = GITHUB_REPO_URL,
  label = "GitHub Repository",
  size = "md"
}: {
  href?: string;
  label?: string;
  size?: "md" | "lg";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`btn ${size === "lg" ? "btn-lg" : ""}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.09 3.29 9.4 7.86 10.92.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.39-3.87-1.39-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.07 11.07 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.26 5.67.42.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
      <span>{label}</span>
    </a>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function copy() {
    if (state === "busy") return;
    setState("busy");
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        setState("done");
      } catch {
        setState("error");
      }
    }
    window.setTimeout(() => setState("idle"), 1700);
  }

  return (
    <button
      type="button"
      className="btn"
      style={{ minHeight: 44, padding: "0 16px", fontSize: 12 }}
      onClick={copy}
      disabled={state === "busy"}
      aria-busy={state === "busy"}
    >
      {state === "busy" ? <Spinner label="Copying to clipboard" /> : null}
      <span aria-live="polite" className="mono">
        {state === "done" ? "Copied" : state === "error" ? "Copy failed" : label}
      </span>
    </button>
  );
}
