# ChessMind research and serving

Use Python 3.12 and uv 0.13.8. `uv sync --frozen` installs the locked CPU serving environment; Docker uses the same lock. `uv run --frozen python -m unittest discover -s tests -v` runs worker-status and evaluation-gate tests. No training occurs in CI.

Research utilities require the separate training extra: `uv sync --frozen --extra train`, then run the dataset/network/coach modules with `uv run --frozen --extra train python -m chessmind.<module>`. Inspect each module's `--help` and the research documentation before launching a bounded experiment. This prevents the serving image from installing the unrelated language-model training stack.

Weights, source games, approved contributions and optimizer states belong in the ignored private data directory. The worker returns only allowlisted public research metadata. A candidate must pass its evaluation and review before promotion. The current original CNN and LoRA coach remain experimental and withheld. See [research evidence](../docs/chessmind-research.md) and [GitHub delivery](../docs/github-delivery.md).
