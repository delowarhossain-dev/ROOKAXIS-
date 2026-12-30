# ChessMind research and serving

Use Python 3.12 and uv 0.13.8. `uv sync --frozen` installs the locked CPU serving environment; Docker uses the same lock. `uv run --frozen python -m unittest discover -s tests -v` runs worker-status and evaluation-gate tests. No training occurs in CI.

Research utilities require the separate training extra: `uv sync --frozen --extra train`, then run the dataset/network/coach modules with `uv run --frozen --extra train python -m chessmind.<module>`. Inspect each module's `--help` and the research documentation before launching a bounded experiment. This prevents the serving image from installing the unrelated language-model training stack.

Weights, source games, approved contributions and optimizer states belong in the ignored private data directory. The worker returns only allowlisted public research metadata. A candidate must pass its evaluation and review before promotion. The current original CNN and LoRA coach remain experimental and withheld. See [research evidence](../docs/chessmind-research.md) and [GitHub delivery](../docs/github-delivery.md).

## Offline AI foundation

The [engineering entry point](../docs/engineering/README.md) includes audits, an exact 30-table dictionary, platform contracts and [40 AI specifications](../docs/engineering/ai/README.md). New benchmark, BM25 retrieval and strict tools need no model download, external inference or GPU. They are offline; the live worker still uses curated fallback. Registry migration 002 adds research metadata and was not applied to a running database during this task.

From this directory:

```powershell
uv run --frozen python -m unittest discover -s tests -v
uv run --frozen python -m chessmind.benchmark validate
uv run --frozen python -m chessmind.benchmark export
uv run --frozen python -m chessmind.benchmark reference
uv run --frozen python -m chessmind.retrieval "রাজার নিরাপত্তা" --locale bn
uv run --frozen python -m chessmind.tools '{"tool":"knowledge.search","input":{"query":"king safety","locale":"en","limit":3}}'
```

Open `../.data/chessmind-foundation/reference/report.html` locally. The 40/40 reference score validates fixtures/scoring and measures no language model. Candidate comparison, expert review, account-consent lineage, authenticated LLM gateway and serving activation remain pending. [Validation](../docs/engineering/foundation-validation.md) records evidence/limits; [evaluation instructions](../docs/engineering/ai/23-model-evaluation-framework.md) define importing real captured outputs.
