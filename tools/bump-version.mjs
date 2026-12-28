#!/usr/bin/env node
/**
 * ROOKAXIS Automated Version Bumper (`node tools/bump-version.mjs <patch|minor|major|X.Y.Z>`)
 * Synchronizes semantic version across `manifest.json`, `website/package.json`, and `Read Me.txt`.
 * Pushing the bumped `manifest.json` to `main` automatically triggers:
 *   1. `.github/workflows/ci.yml` (24-suite DOM + Engine + Next.js verification)
 *   2. `.github/workflows/deploy-pages.yml` (live GitHub Pages website & .zip update)
 *   3. `.github/workflows/release.yml` (automated tagged GitHub Release with SHA-256 assets)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (process.argv[2] || "patch").trim();

const manifestPath = path.join(ROOT, "manifest.json");
const webPkgPath = path.join(ROOT, "website", "package.json");
const readmePath = path.join(ROOT, "Read Me.txt");

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const [maj, min, pat] = String(manifest.version || "4.3.1")
  .split(".")
  .map((n) => parseInt(n, 10) || 0);

let nextVersion = arg;
if (arg === "patch") nextVersion = `${maj}.${min}.${pat + 1}`;
else if (arg === "minor") nextVersion = `${maj}.${min + 1}.0`;
else if (arg === "major") nextVersion = `${maj + 1}.0.0`;
else if (!/^\d+\.\d+\.\d+$/.test(arg)) {
  console.error("Usage: node tools/bump-version.mjs <patch|minor|major|X.Y.Z>");
  process.exit(1);
}

manifest.version = nextVersion;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

if (fs.existsSync(webPkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(webPkgPath, "utf8"));
  pkg.version = nextVersion;
  fs.writeFileSync(webPkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
}

if (fs.existsSync(readmePath)) {
  const txt = fs.readFileSync(readmePath, "utf8").replace(/ROOKAXIS v\d+\.\d+(?:\.\d+)?/g, `ROOKAXIS v${nextVersion}`);
  fs.writeFileSync(readmePath, txt, "utf8");
}

console.log(`[ROOKAXIS Release] Bumped version to v${nextVersion}`);
