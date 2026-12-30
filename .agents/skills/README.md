# Project video skills

Installed with the user's requested `npx skills add … --skill brag`, using pinned,
sanitized local checkouts with `--agent codex --yes --copy --no-telemetry`.
The supporting Hyperframes skills are installed alongside it.

| Directories | Upstream | Exact source commit | License |
| --- | --- | --- | --- |
| `brag` | https://github.com/latent-spaces/brag | `51a7c5adb8d8dbd766882b12aa35dd167dfa358f` | MIT, included in directory |
| `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use` | https://github.com/heygen-com/hyperframes | `427caa5ee81a01bec85a3a4a3f1d0ca20b3a78e5` | Apache-2.0, included in each directory |

Only skill code and documentation were fetched. Upstream music, SFX, demo videos
and other bundled media were excluded. References to omitted optional assets in
upstream documentation do not imply those assets are installed. The website film
uses intentionally silent original motion and the project's existing SVG pieces.

The CLI-generated `skills-lock.json` contained machine-specific temporary paths
because the sanitized sources were local. It is omitted; this provenance record
provides portable source URLs and exact commits instead. These vendored skills
are available to subsequent Codex sessions. Reinstall deliberately from the
pinned sources if updating; do not blindly run references that fetch media.
