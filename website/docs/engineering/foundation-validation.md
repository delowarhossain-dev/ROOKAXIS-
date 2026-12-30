# Foundation validation record

## Scope

This records local checks for the selected repository audit, engineering specification and first AI foundation. Earlier [platform validation](../platform-validation.md) is separate; its Docker, browser, Rust and backup results are not newly run evidence here.

| Check / working directory | Result |
| --- | --- |
| `npm test` / `website` | **68/68 passed**: rules, review, variants, rooms, local learning and study |
| `npm test` / `website/services/api` | **18/18 passed**: 10 existing and 8 new registry tests |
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

Rust source was audited but unchanged. Cargo was unavailable on the checked PATH/standard installation location, so Rust tests were **not rerun**. No fresh full Docker stack, browser interaction, native PostgreSQL multi-session concurrency, load, backup/restore, public deployment or static Next.js export was performed. Earlier runbooks retain their own evidence. PGlite tests cannot prove production distributed-lock behavior or role isolation.

The research registry lacks operator API/roles, artifact attestation, consent-to-registry bridge and serving activation. Tools/retrieval are offline and not wired into the worker/gateway. Both new candidates remain disabled/unpinned; actual comparison is **not run**. Independent chess/bilingual review of golden cases and knowledge is pending. [Backlog](implementation-backlog.md) and [AI debt](ai/40-ai-technical-debt-register.md) define acceptance before activation.

No migration was applied to the running account database. No push, deployment, publication or paid compute occurred. User-provided root Mermaid PNGs were preserved. Foundation source/docs remain working-tree changes for review.
