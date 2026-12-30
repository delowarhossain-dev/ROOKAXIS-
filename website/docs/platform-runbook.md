# Local account platform

Run all commands from `website/`. The extension is a separate product and is not required by this stack.

## Start and stop

Install Docker Desktop with a working Linux engine. On Windows the optional `infra/setup-windows.ps1 -InstallRuntime` installs the runtime; a required OS restart is never automatic.

```powershell
npm run platform:setup
npm run platform:up
npm run platform:status
```

The first build downloads Node, Rust and Python images and CPU PyTorch. It can be slow on an 8 GB computer. The setup script builds images sequentially to keep the compilers from exhausting host memory. Wait for the services before opening:

- Platform: <http://localhost:8080/play/?mode=online>
- ChessMind: <http://localhost:8080/play/?mode=coach>
- Local verification/reset emails: <http://localhost:8025>
- Readiness: <http://localhost:8080/api/v1/health>

Use the same `localhost` origin for account callbacks and cookies. Register two accounts and open the verification links in Mailpit to exercise rated matchmaking. Guest sessions can play casual games. Mailpit is a local inbox, not a public mail delivery provider.

`npm run platform:down` stops the stack and retains its private data. `npm run platform:up` rebuilds changed code. Docker configuration and random local secrets live in ignored `infra/.env`. Keep secrets private. Do not expose Postgres, Redis or the worker directly.

## Services and durable state

| Service | Responsibility | Storage |
| --- | --- | --- |
| Nginx | Exported Next.js UI, API and WebSocket gateway | Built website |
| NestJS / Better Auth API | Accounts, verification/reset/deletion, profiles, matching, challenges, ratings, reports, study queue | Postgres, Redis |
| Rust game service | Legal moves, authoritative clocks, draw/resign, reconnect, durable event acknowledgment | Postgres leases, events and outbox |
| Python study worker | Stockfish, legal variation checks, curated English/Bengali explanations, research metadata | Readonly model directory |
| Postgres | Accounts, active games, archives, rating history, consent, moderation, jobs | `.data/platform/postgres/` |
| Redis | Short-lived single-use socket tickets and request limits | `.data/platform/redis/` |

Study access is blocked while the account has a live human game. Matchmaking cancels existing study jobs and clears results. A browser-local study tool cannot establish fair play outside this platform.

## Validation

The completed local rehearsal, measured model release decision and browser evidence are recorded in [platform validation](platform-validation.md).

```powershell
npm test
npm run typecheck
npm run build
npm run test:platform
npm run build:platform
cd services/game
cargo test --locked -j 1
```

Python checks run from `ai/` with its environment: `python -m unittest discover -s tests`. End-to-end validation must also cover actual email verification, two-account matching, reconnect and persisted results; unit tests alone do not prove a deployment is ready.

After the Docker stack is healthy, `npm run test:platform:e2e` creates synthetic QA accounts in local Mailpit and checks verification, study, rated matching, legal/illegal moves, reconnect, checkmate, persisted rating, contribution withdrawal and password reset. It accepts localhost origins only and writes a credential-free report to `output/platform/rehearsal.json`. Set `$env:PLATFORM_TEST_RECOVERY='1'` for an isolated local rehearsal that also restarts the game service during its synthetic game; use that option only when no other local games are in progress. Clear the variable afterward with `Remove-Item Env:PLATFORM_TEST_RECOVERY`.

## Backup and restore rehearsal

```powershell
npm run platform:backup -- -Destination .data/platform/backups
powershell -NoProfile -ExecutionPolicy Bypass -File infra/restore-check.ps1 -Backup <absolute-path-to-dump>
```

Read the restore script before use. It restores to a separate scratch database rather than replacing the live database. Protect database dumps, `infra/.env` and private model artifacts. Define retention, off-machine backups and a scheduled restore rehearsal before public launch.

## Operator access and launch boundaries

Set `BOOTSTRAP_ADMIN_EMAIL` to an existing verified operator's email in `infra/.env`, then restart the API. Role checks protect report resolution and audit history. Treat reports as human review inputs; model outputs are not evidence for automatic cheating sanctions.

Implemented account, game and rating services form a local platform release. Public launch still needs HTTPS/domain and SMTP configuration, deployment-specific security review, recovery drills, operational alerts, load/capacity testing and documented moderation/retention procedures. Shared tournaments/clubs, cross-device studies, broad course content, billing and official federation integration are separate work. Variants and the tournament organizer currently stay local to the browser.
