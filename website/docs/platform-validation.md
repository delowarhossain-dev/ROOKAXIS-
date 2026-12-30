# Local platform validation

This records the local implementation rehearsal on 30 December 2026. It is a record of observed results, not public production certification. Changes are confined to `website/`; the extension was not packaged or changed.

## Running release

- Website: <http://localhost:8080>
- Account and guest matchmaking: <http://localhost:8080/play/?mode=online>
- ChessMind: <http://localhost:8080/play/?mode=coach>
- Local verification/reset inbox: <http://localhost:8025>
- Readiness: <http://localhost:8080/api/v1/health>

Use `localhost` consistently for account cookies and email callbacks. The Docker gateway serves the final frontend build. The separate development/static preview uses the legacy guest companion described in the README.

## Automated results

| Check | Recorded result |
| --- | --- |
| Website chess, rooms, training, variants, notebook and AI checks | 68 passed |
| Account API tests | 10 passed |
| Python worker/evaluation checks | 5 passed |
| Rust game checks | 7 passed |
| Production Next.js build, TypeScript and static export | Passed |
| API TypeScript and Docker image build | Passed |
| API production dependency audit | Zero findings at rehearsal |
| Complete platform rehearsal | 13 passed |
| Backup and isolated database restore | Passed |

The credential-free end-to-end report is `output/platform/rehearsal.json`, run `33bdf29290`, completed at `2026-12-30T06:13:38.096Z`. It covers real verification/reset mail, two verified accounts, durable Bengali study, explicit contribution and withdrawal, rated matching, assistance gating, legal/illegal move handling, restart recovery, reconnect/idempotency, checkmate/archive/Glicko-2 persistence, and account blocking. Synthetic QA accounts remain in the local database.

The restore rehearsal used `rookaxis-20261230-121501.dump` and a separate scratch database. Restored counts were 3 games, 9 events and 2 rating results. The live database was not replaced. Backup SHA-256:

```text
63c919aafc8c731aa5da8a6bde058dea2c42838860b9fc5208368b8eab5599bd
```

Private dumps, account data, secrets and weights remain under ignored directories and must not be added to the repository.

## Browser observations

The final account lobby spans the desktop workspace and exposes readable dark inputs, selected time controls and account actions. A fresh ChessMind visit establishes a guest identity before requesting its protected session. Guest matchmaking search and cancellation completed successfully.

English desktop and Bengali mobile views were inspected. The 390-pixel Online and ChessMind model views had a 390-pixel document width with no horizontal overflow. A fresh browser session recorded zero console errors or warnings through study/model, language and matchmaking interactions.

Screenshots are saved under `output/playwright/`:

- `platform-account-desktop.png`
- `platform-account-mobile-bn.png`
- `chessmind-study-desktop.png`
- `chessmind-model-desktop.png`
- `chessmind-model-mobile-bn.png`
- `platform-film-desktop.png`
- `platform-film-mobile.png`

The original local 22-second landscape film loaded with media readiness 4, no media error, and reached its ended state at 22 seconds. Replay advanced from 9.363 to 10.565 seconds while unpaused. At 390 pixels, the separate portrait source advanced from 5.383 to 6.383 seconds with readiness 4, no media error and no horizontal overflow. It starts muted and has native sound/caption controls. Original effects/foley accompany the scene; no third-party video generation or music is claimed.

## Model release decision

The original 751,121-parameter residual policy network was trained on 2,921 positions and evaluated on 579 held-out positions. Top-1 agreement was 10.36% versus a 9.67% frequency baseline; top-3 was 25.56% versus 19.52%. Mistake Brier worsened to .15338 versus .1411 on 100 labelled examples. The quality gate failed, so the candidate stays experimental and is withheld from live inference. These figures establish no Elo or reliable coaching/classification quality.

The separate Qwen2.5-0.5B LoRA experiment completed 12 training steps and saved a checkpoint. Generation evaluation remains pending after encountering the host's memory limit. It is fine-tuning of an existing model and remains withheld. Live ChessMind uses Stockfish and curated English/Bengali explanations. See [research notes](chessmind-research.md) for provenance and consent boundaries.

## Remaining public launch work

Configure the production domain, HTTPS and real SMTP; perform deployment-specific security and capacity testing; set up alerts, off-machine backups and scheduled restore drills; and define operational moderation and retention procedures. Shared tournaments/clubs, cross-device studies, broad courses, billing and official federation integration remain separate work. Variants and the tournament organizer currently operate locally in the browser. Account contributions require an approved export/model-lineage activation workflow before they can enter a serving model.

See [the runbook](platform-runbook.md) for start/stop, backup and validation commands.
