#!/usr/bin/env node
/**
 * Packages the root ROOKAXIS Chrome MV3 extension into
 * `website/public/downloads/rookaxis-extension.zip` + `package-meta.json`.
 * Explicitly excludes `docs/` (including `docs/chrome-web-store/`),
 * `website/`, `rookaxis-chrome-webstore-kit/`, `node_modules/`, `.git/`, and `dist/`.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(websiteRoot, "..");
const outDir = path.join(websiteRoot, "public", "downloads");
const stageDir = path.join(websiteRoot, ".ext-stage");
const zipPath = path.join(outDir, "rookaxis-extension.zip");
const metaPath = path.join(outDir, "package-meta.json");

const INCLUDE_ENTRIES = [
  "manifest.json",
  "background.js",
  "offscreen.html",
  "offscreen.js",
  "popup.html",
  "popup.js",
  "Read Me.txt",
  "assets",
  "content",
  "engine",
  "icons",
  "lib",
  "tools"
];

function rmRf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

rmRf(stageDir);
fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

for (const rel of INCLUDE_ENTRIES) {
  const src = path.join(repoRoot, rel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required extension entry: ${rel}`);
  }
  copyRecursive(src, path.join(stageDir, rel));
}

// Verify manifest icon paths inside stageDir and ensure docs/chrome-web-store is excluded
const manifest = JSON.parse(fs.readFileSync(path.join(stageDir, "manifest.json"), "utf8"));
const iconPaths = [
  ...Object.values(manifest.icons || {}),
  ...Object.values((manifest.action && manifest.action.default_icon) || {})
];
for (const relIcon of iconPaths) {
  const full = path.join(stageDir, relIcon);
  if (!fs.existsSync(full)) {
    throw new Error(`Manifest icon missing in staged package: ${relIcon}`);
  }
}
if (fs.existsSync(path.join(stageDir, "docs", "chrome-web-store"))) {
  throw new Error("docs/chrome-web-store must NEVER be included in the extension package");
}

const tmpZipPath = path.join(websiteRoot, `.rookaxis-pkg-${process.pid}.zip`);
rmRf(tmpZipPath);
rmRf(zipPath);

if (process.platform === "win32") {
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${stageDir.replace(/'/g, "''")}', '${tmpZipPath.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::Optimal, $false)`
    ],
    { stdio: "inherit" }
  );
  fs.renameSync(tmpZipPath, zipPath);
} else {
  execFileSync("zip", ["-qr", tmpZipPath, "."], { cwd: stageDir, stdio: "inherit" });
  fs.renameSync(tmpZipPath, zipPath);
}

const zipBytes = fs.readFileSync(zipPath);
if (zipBytes.byteLength < 20 * 1024 * 1024) {
  throw new Error(
    `Packaged ZIP is unexpectedly small (${(zipBytes.byteLength / (1024 * 1024)).toFixed(2)} MB); expected ~44+ MB with Stockfish 19 + Lc0 + Maia weights.`
  );
}
const sha256 = crypto.createHash("sha256").update(zipBytes).digest("hex");

function countFiles(dir) {
  let count = 0;
  let bytes = 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const sub = countFiles(p);
      count += sub.count;
      bytes += sub.bytes;
    } else {
      count += 1;
      bytes += fs.statSync(p).size;
    }
  }
  return { count, bytes };
}

const totals = countFiles(stageDir);
const meta = {
  name: manifest.name,
  shortName: manifest.short_name || "ROOKAXIS",
  version: manifest.version,
  zipFileName: "rookaxis-extension.zip",
  zipBytes: zipBytes.byteLength,
  zipSizeMB: (zipBytes.byteLength / (1024 * 1024)).toFixed(2),
  unpackedBytes: totals.bytes,
  unpackedSizeMB: (totals.bytes / (1024 * 1024)).toFixed(2),
  fileCount: totals.count,
  sha256,
  builtAt: new Date().toISOString()
};
fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf8");
rmRf(stageDir);

console.log(
  `[ROOKAXIS Packager] Built rookaxis-extension.zip (${meta.zipSizeMB} MB, ${meta.fileCount} files, sha256=${sha256.slice(0, 16)}...)`
);
