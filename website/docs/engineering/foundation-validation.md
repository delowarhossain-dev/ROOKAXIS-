# Foundation validation record

## Scope

This records checks for the selected repository audit, engineering specification and first AI foundation, followed by website reliability and GitHub delivery verification. Earlier [platform validation](../platform-validation.md) is separate; the linked Actions runs below provide new evidence for this milestone.

| Check / working directory | Result |
| --- | --- |
| `npm test` / `website` | **68/68 passed**: rules, review, variants, rooms, local learning and study |
| `npm test` / `website/services/api` | **21/21 passed** after archive pagination and HTTP cursor regressions; includes 8 registry tests |
| `.venv/Scripts/python.exe -m unittest discover -s tests -v` / `website/ai` | **28/28 passed**: 5 existing, 16 benchmark/retrieval and 7 tool/CLI tests |
| `npm run typecheck` / website | Passed |
| `npm run build:platform` / website | Passed; TypeScript account API build |
| `npx tsx scripts/document-schema.ts` / API | **30 tables** from migrations in a fresh empty PGlite instance |
| Repeated schema generation | Identical SHA-256: `c71629861658ab4a8a2722e0ec12649035a4bd7b2f501e7560503488ef7f56be` |
| `python -m chessmind.benchmark validate` / AI | 20 families, 40 cases, en20/bn20; rules-valid fixtures |
| `python -m chessmind.benchmark export` / AI | 40 requests without expected answer fields |
| `python -m chessmind.benchmark reference` / AI | **40/40 fixture checks**; `reference-fixture`, `promotionEligible=false` |
| Retrieval smoke / AI | English/Bengali king-safety queries return original note IDs; unknown token abstains |
| Windows UTF-8 CLI regression / AI | Bengali retrieval and typed search output pass even with legacy `PYTHONIOENCODING=ascii` |
| Documentation structure and links | 54 engineering Markdown files; exact AI sequence 01–40; no missing local Markdown link targets |

Golden SHA-256: `a6b836553ec7ab6f9e4ee7402dc16fdbb17341b41f55dbb34c52b41143abb752`. Private standalone output is `website/.data/chessmind-foundation/reference/report.html` plus `report.json`; exported requests/fixture responses are ignored artifacts. The [evaluation contract](ai/23-model-evaluation-framework.md) describes real captured-output imports. Reference results measure the fixtures/scorer, not model strength, factual prose quality or Bengali fluency.

## Behaviors exercised

Added Python tests cover special moves, invalid boards/types, bounded/terminal lines, exact facts, locale/source checks, missing/duplicate/unknown responses, nonfinite JSON, hostile HTML metadata and refusal failures. Registry tests cover migration reapplication preserving runtime rows, default-off eligibility, protected partitions, mismatched lineage, incomplete/reference rejection, same-model held-out/hash review, immutable identities/deletion/history and revoked recorded training data.

The generator uses a new empty database and never inspects or mutates a running account database. Existing website tests include a bounded synthetic learner fit as a unit fixture; no new foundation-model training experiment, adapter, GPU job or downloaded model was produced.

## Limits and remaining acceptance

Cargo was unavailable locally; Rust tests and production image builds run on GitHub instead. [Foundation run 52712046554](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/runs/52712046554) passed all six jobs at commit `130f2e51acba9c0d7d920a398e840fa8681bc2bc`: workflow validation, website tests/types/static export, API tests/build/audit, Rust tests, locked Python tests, and the real Docker stack with restart recovery, isolated backup restore and versioned GHCR image publication. This is a disposable verification stack, not an always-on public backend.

[Browser job 163143407571](https://github.com/delowarhossain-dev/ROOKAXIS-/actions/runs/52713965240/job/163143407571) subsequently passed **8/8** Chromium tests across desktop and Pixel 7 views, using the exact Pages export artifact. It covered saved legal moves, illegal-move rejection, unavailable online services, Bengali preferences, viewport fit and archive error/retry/deduplication. The archive browser case uses an explicit API fixture; database/authorization tests are separate. That overall run failed on dependency-update problems, so the browser result alone does not qualify that commit for deployment. The delivery workflow requires every job, including real-stack verification, to pass.

PGlite tests and the Docker rehearsal cannot prove production multi-session concurrency, distributed-lock behavior under load, role isolation or availability. Public backend deployment and load acceptance remain launch gates. The generated dictionary excludes PostgreSQL 18's additional NOT NULL constraint catalog entries because nullability is already listed per column; the committed output remains identical with the updated test engine.

The research registry lacks operator API/roles, artifact attestation, consent-to-registry bridge and serving activation. Tools/retrieval are offline and not wired into the worker/gateway. Both new candidates remain disabled/unpinned; actual comparison is **not run**. Independent chess/bilingual review of golden cases and knowledge is pending. [Backlog](implementation-backlog.md) and [AI debt](ai/40-ai-technical-debt-register.md) define acceptance before activation.

No migration was applied to an existing user account database. Source/docs were committed and pushed to `main`; Actions applied migrations only to disposable verification databases and published the verified images described above. No paid service or model compute was provisioned. User-provided root Mermaid PNGs were preserved. See [GitHub delivery](../github-delivery.md) for the exact-artifact release path and live-hosting boundary.
