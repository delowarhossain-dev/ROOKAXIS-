# ROOKAXIS engineering specification v1.0

This is the repository-grounded response to the Full Chess Platform and Chess Intelligence blueprints. The selected milestone is repository audit, complete engineering specification and the first AI foundation implementation. It does not certify the full long-term platform as implemented or deployed.

Read [the master specification](platform-master-spec.md), [platform audit](platform-audit.md), [AI audit](ai-audit.md), [database specification](database-spec.md), [realtime specification](realtime-spec.md) and [product specification](product-spec.md). The [generated database dictionary](database-reference.md) lists all 30 implemented tables, columns, defaults, constraints, indexes and enforced relationships. [Future domain schemas](target-domain-schema.md) describe the remaining product domains without applying speculative migrations. [The AI index](ai/README.md) maps every one of the blueprint's 40 required documents. [Dependency review](dependency-review.md) records source links and unresolved artifact decisions.

## First foundation delivery

[Validation evidence](foundation-validation.md) records local checks and remaining gates. [REST contracts](api-contracts.md) cover existing routes and input/output permissions; the [implementation backlog](implementation-backlog.md) decomposes next work into concrete code/data changes, acceptance and reversal.

| Blueprint item | Evidence and boundary |
| --- | --- |
| Repository audit | Platform and AI audit documents; observations distinguish runtime from legacy/local tools |
| Architecture and 40 AI specifications | This directory and the complete numbered AI index |
| Qwen/Gemma comparison | Golden requests, offline importer and reports implemented; actual model inference **not run** |
| Engine/model dependency review | Primary-source review; exact artifact pins and some weights rights still pending |
| Dataset registry and provenance | Seven additive SQL tables, review/lineage gates, immutable identities and tests; no operator API |
| AI PostgreSQL schema | Migration 002 and generated dictionary; no migration applied to the running account database during this task |
| Knowledge and retrieval | Six existing original bilingual notes plus new offline BM25 prototype; expert review and pgvector pending |
| Isolated Stockfish | Existing private authenticated subprocess worker retained and specified |
| Gateway and typed tools | New strict offline position/line/search dispatcher; existing API jobs/worker documented; authorized LLM gateway remains future |
| Golden benchmark and dashboard | 20 original families, 40 bilingual cases, JSON/standalone HTML reports; fixture run is not a model-quality score |

## Reproduce locally

From `website/ai/`, use the locked environment:

```powershell
uv run --frozen python -m unittest discover -s tests -v
uv run --frozen python -m chessmind.benchmark validate
uv run --frozen python -m chessmind.benchmark export
uv run --frozen python -m chessmind.benchmark reference
uv run --frozen python -m chessmind.retrieval "king safety" --locale en
uv run --frozen python -m chessmind.tools '{"tool":"knowledge.search","input":{"query":"king safety","locale":"en","limit":3}}'
```

Default reports and requests are private ignored files in `website/.data/chessmind-foundation/`. Open `reference/report.html` locally. The reference command checks fixtures and the scorer; it loads no model. See [evaluation](ai/23-model-evaluation-framework.md) for importing actual captured outputs.

From `website/`, run `npm test`, `npm run test:platform`, `npm run typecheck` and `npm run build:platform`. Regenerate the dictionary from `website/services/api/` with `npx tsx scripts/document-schema.ts`; this uses a fresh PGlite database. A Linux/Docker deployment rehearsal and operator acceptance remain separate from these local checks.

## Status vocabulary

**Existing** means present before this milestone. **Foundation** means added and locally verifiable here. **Specified** is an implementation contract awaiting code. **Research** means withheld evidence that cannot support a production quality claim. **Launch gate** requires deployment-specific evidence, not another document. These statuses apply throughout the set. Numeric service objectives are proposed targets until measured.
