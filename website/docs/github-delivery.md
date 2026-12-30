# GitHub delivery and operating boundary

Development is released to `main` in verified commits. The website and platform live under `website/`; extension source and the extension release workflow are independent. Website builds never run `package:ext`, package the extension, or replace its release assets.

## Verification and delivery

`Platform Quality & Delivery` runs on `main`, `ship/**`, `feat/**`, development branches and website pull requests. Parallel jobs check workflow syntax; website rules/storage/rooms/model tests, TypeScript and the Pages export; account API tests/build, generated schema consistency and production dependency audit; locked Rust tests; and the Python worker using the committed CPU dependency lock. The worker also validates all 40 bilingual golden cases and runs the deterministic reference harness. This is a fixture check, not a measured model result. Node 26 and Rust 1.97 match the production containers. Python 3.12 matches the worker image.

The browser job downloads that exact Pages export without rebuilding. Chromium checks desktop and mobile views at the repository base path: legal and illegal pass-and-play moves, saved-game reload, unavailable account service and retry, local navigation, Bengali preferences and horizontal overflow. The suite also serves the same files under a test Pages hostname in Chromium and runs the real Stockfish worker. It checks film studies, bilingual previews, reset, cancellation and the separation between device study and server fair-play refusals. A separate browser case uses an explicit API fixture to check archive pagination failure/retry and duplicate suppression; real authorization and database pagination are verified by the API tests. It starts a static-only loopback server, with no fallback API. The HTML report and failure traces/screenshots are kept for 7 days. Locally, after building with the same `NEXT_PUBLIC_BASE_PATH`, use `npm run test:browser`; install Chromium with `npx playwright install chromium` first. CI installs the browser on its disposable runner.

After these pass, a disposable Ubuntu runner builds all four production images sequentially to control peak memory. It starts Postgres, Redis, Mailpit, API, Rust games, Stockfish worker and the web gateway. The rehearsal registers and verifies two accounts, verifies study answers, consent and withdrawal, rated matching, illegal-move rejection, restart recovery, idempotency, checkmate persistence, rating application, archives, blocking and password reset. It also checks video range responses, the 3D model and private-path exclusion. A database dump is restored into a separate database; user/game/event/rating row counts must agree.

Runner passwords, emails, databases, dumps, contributions and model weights are never uploaded. Only the credential-free JSON reports and image digest manifest are retained for 14 days. The static Pages export is retained for 7 days. Failed commands fail the workflow. Platform verification performs no training or paid model calls. A separate manually dispatched `Render Website Launch Film` workflow checks and renders the silent website film; it does not run on every platform commit. Its source, plan and download instructions are in [`brag-output`](../../brag-output/README.md).

On a successful `main` push or explicit validation dispatch, the exact images exercised by the rehearsal are pushed to:

```
ghcr.io/delowarhossain-dev/rookaxis-web:<full-commit-sha>
ghcr.io/delowarhossain-dev/rookaxis-api:<full-commit-sha>
ghcr.io/delowarhossain-dev/rookaxis-game:<full-commit-sha>
ghcr.io/delowarhossain-dev/rookaxis-ai:<full-commit-sha>
```

Use the digests in the workflow's `platform-evidence/images.txt` when deploying. A failed publish blocks Pages. Rerunning the commit is supported; no mutable `latest` tag is used. Images target Linux amd64, matching the tested GitHub runner. Other architectures are unverified. Package visibility is controlled in GitHub Packages; a private package requires a read credential on the deployment host. The Actions `GITHUB_TOKEN` handles CI publication; no personal token is stored in the repository.

`Deploy Verified Website` consumes the Pages artifact from that exact successful main run. It checks the run's repository, event and conclusion, and rejects a superseded main SHA before deployment. It does not rebuild the site or package extension assets. The current project-site base path is `/ROOKAXIS-`; update and verify that build setting before moving to a root custom domain.

## Automatic website dependency delivery

`Deliver Verified Dependencies` runs after successful platform verification, every
six hours, or on explicit dispatch. GitHub's native auto-merge setting is disabled;
this workflow implements a narrower serialized policy using the repository's
temporary `GITHUB_TOKEN`. No personal token is stored. It executes only the
delivery script checked out from `main`; it never executes PR code in its
privileged job and never consumes an untrusted artifact.

Only same-repository Dependabot PRs targeting `main`, under the website npm branch
prefix, are eligible. Changes must be modifications to the website/API package
manifests and lockfiles. Manifest edits can only update existing registry semver
dependencies; script changes, new dependency sources, workflow changes, extension
edits and other product changes require engineering review. Lockfile-only updates
still require the complete platform pipeline.

The workflow first requires a green current `main`. It updates an eligible branch
with current `main` when GitHub can merge it cleanly, then explicitly dispatches
the full platform workflow. All seven required jobs, including browser tests and
the real-stack recovery rehearsal, must succeed for the current head. It commits
the exact tested tree with the tested main/head as parents and performs a non-force
ref update. A concurrent change to `main` causes GitHub to reject the update. It
never overwrites a conflict or merges through failed, missing or pending checks.
One dependency update is delivered per invocation.

Because writes made by `GITHUB_TOKEN` do not trigger normal push workflows, the
script explicitly dispatches `Platform Quality & Delivery` on the new `main`.
That run publishes verified images and hands the exact export to Pages. A later
scheduled invocation recovers a missing dispatch before considering another merge.
Conflict or permission failures remain visible in Actions and require the agent to
repair the underlying change; this is not a promise that arbitrary future updates
can never conflict. Mixed extension/workflow dependency PRs are deliberately
excluded from this website-only policy.

## What GitHub hosts

GitHub stores source/history, runs tests, publishes container images and serves the static website at <https://delowarhossain-dev.github.io/ROOKAXIS-/>. [GitHub Pages is static hosting](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Accounts, live games, queues and persistent databases require an always-on deployment host. GitHub Actions is used for disposable verification, not as the live game server. Container publication follows [GitHub's registry workflow](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images).

For a persistent host, use the runbook's private configuration and volumes, authenticate to GHCR if needed, then set `ROOKAXIS_IMAGE_PREFIX=ghcr.io/delowarhossain-dev/rookaxis` and `ROOKAXIS_IMAGE_TAG=<verified-sha>`. Run `docker compose --env-file infra/.env -f infra/compose.yml pull` followed by `up -d --no-build`. Keep the gateway behind HTTPS, configure real transactional email, and finish the public-launch requirements in [platform-runbook.md](platform-runbook.md). The development Compose file defaults to loopback-only ports and Mailpit; it is a rehearsal baseline.

## Rollback and data

Record the previous deployed image digests and take an encrypted off-host database backup before a release. Change the image tag back to the previous verified SHA and use `up -d --no-build` to roll application containers back. **Do not automatically roll the database back.** New migrations must be additive and compatible with the previous application version. Restore a backup only as a deliberate recovery operation, after validating it in an isolated database. Database and model artifacts remain separate from images and static exports.

The extension workflow runs only for extension paths or an explicit dispatch. `.github/workflows/release.yml` remains independent. No extension version, tag or release asset is changed by platform delivery.
