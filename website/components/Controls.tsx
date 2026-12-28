"use client";

import { useState } from "react";
import { DOWNLOAD_URL, META_URL, ZIP_SIZE_MB } from "@/lib/motion";

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="spinner">
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Verifies the packaged MV3 ZIP bundle asynchronously and triggers download with WCAG 2.2 AA status feedback. */
export function DownloadButton({
  size = "md",
  label = `Download ROOKAXIS v4.3 (${ZIP_SIZE_MB})`
}: {
  size?: "md" | "lg";
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      let shaShort = "";
      const metaRes = await fetch(META_URL, { cache: "no-store" });
      if (!metaRes.ok) throw new Error(String(metaRes.status));
      const meta = await metaRes.json();
      if (meta?.sha256) shaShort = ` · SHA-256 ${String(meta.sha256).slice(0, 12)}…`;
      const a = document.createElement("a");
      a.href = DOWNLOAD_URL;
      a.download = "rookaxis-v4.3-mv3-extension.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setMsg(`Download started${shaShort}. Extract & Load Unpacked in chrome://extensions.`);
    } catch {
      setMsg("Run `npm run package:ext` inside `website/` to generate the local extension ZIP.");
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
        data-cursor
      >
        {busy ? <Spinner label="Verifying and starting extension download" /> : null}
        <span>{label}</span>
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
      data-cursor
    >
      {state === "busy" ? <Spinner label="Copying to clipboard" /> : null}
      <span aria-live="polite" className="mono">
        {state === "done" ? "Copied" : state === "error" ? "Copy failed" : label}
      </span>
    </button>
  );
}
