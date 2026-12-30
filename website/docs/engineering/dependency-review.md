# Dependency and candidate review

Primary project/model pages were checked for this foundation task. This is an engineering inventory, not an artifact-specific legal opinion or permission to redistribute. Record exact revision, license text hash, source/build provenance, weight provenance and notices for the actual shipped artifact before release.

| Dependency | Verified source / current decision | Integration requirement |
| --- | --- | --- |
| Qwen3.5-9B | [Canonical model card](https://huggingface.co/Qwen/Qwen3.5-9B) lists Apache-2.0 | Disabled candidate; pin full commit, tokenizer/chat template and compatible runtime before comparison |
| Gemma 4 12B | [Canonical model card](https://huggingface.co/google/gemma-4-12B) lists Apache-2.0 and gemma4_unified architecture | Disabled comparison candidate; do not infer current artifact terms from older Gemma releases |
| Stockfish | [Official repository/license](https://github.com/official-stockfish/Stockfish) lists GPL-3.0 | Retain isolated UCI service. Inventory shipped native/JS/WASM binaries, source/build instructions, license and notices separately |
| Maia-3 | [Code repository](https://github.com/CSSLab/maia3) lists AGPL-3.0; [23M card](https://huggingface.co/UofTCSSLab/Maia3-23M) points to the repository for code/weights terms | Research-only; no weights downloaded. Paper CC BY 4.0 does not by itself establish weights rights; resolve exact checkpoint terms before use |
| Lc0 | [Official COPYING](https://github.com/LeelaChessZero/lc0/blob/master/COPYING) contains GPL v3 | Optional research engine; code, build, backend and each neural weight artifact need separate inventory |
| shakmaty | [Upstream](https://github.com/niklasf/shakmaty) has GPL licensing; local Rust package declares AGPL-3.0-or-later | Preserve notices/source availability and resolve whole-product distribution policy; replacing the board component alone does not settle licensing |
| chessops | [Upstream](https://github.com/niklasf/chessops) carries GPL licensing; currently in website dependencies | Inventory bundled browser rules artifacts and corresponding source/notice path |

The checked-in Python training extra currently pins Transformers `>=4.51,<5`; this is not evidence of compatibility with either new candidate architecture. Do not update the serving lock or download multi-gigabyte weights just to fill a comparison table. Create an isolated, pinned experimental environment after reviewing the candidate's documented loader and measuring memory on the intended hardware.

Server subprocess separation is an architectural boundary, not a universal license exemption. Browser-delivered engines/rules are distributed artifacts and must be included in the release inventory. Neural weights, datasets, paper prose, code and adapters can carry different terms. Source/license metadata in the registry records a review; it does not create rights. Commercial compatibility and obligations for a concrete release require artifact-specific review.

Candidate status is machine-readable in [model-candidates.json](../../ai/configs/model-candidates.json): no enabled model, no pinned revision, no completed benchmark. The [selection report](ai/04-foundation-model-selection-report.md) defines how evidence will decide between them. No model winner is declared by this milestone.
