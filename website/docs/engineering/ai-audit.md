# ChessMind AI audit

## Current execution path

`services/api/src/study.ts` authenticates through the account API, checks active games and writes a durable `ai_jobs` request. Its lease token prevents an expired/cancelled worker from delivering results later. The private FastAPI worker authenticates `X-Worker-Secret`, starts an isolated UCI Stockfish subprocess and replays every returned principal variation with python-chess. Current coaching is curated English/Bengali text and bounded engine facts. It is not a running large language model.

`ai/chessmind/network.py`, dataset/training utilities and the Qwen2.5 LoRA experiment are research assets. Existing [research notes](../chessmind-research.md) record earlier measurements and limitations. The current milestone has not repeated that training, downloaded Qwen3.5/Gemma weights or established an Elo, language-quality score or production model release.

| Area | Existing state | Foundation increment | Remaining gap |
| --- | --- | --- | --- |
| Engine truth | Stockfish, legal replay, semaphore and bounded search | Exact tool/service contract | OS/container quotas, overload and cancellation rehearsal |
| Knowledge | Six original bilingual notes | Unicode-aware lexical BM25, source IDs and abstention | Expert sign-off, broad coverage, embeddings and retrieval evaluation |
| Models | Withheld experimental CNN/LoRA artifacts | Disabled candidate inventory and comparison protocol | Revision pins, compatible runtime, hardware and actual captured outputs |
| Data | Opt-in contributions and withdrawal tracking | Provenance/partition/eligibility registry DDL | Atomic export lineage across existing consent tables and new registry |
| Evaluation | Narrow previous research gates | 40 original cases, offline importer, exact facts, JSON/HTML reports | Independent review, larger hidden set, explanation entailment and human rubrics |
| Release | File-based research cards | Immutable evaluation/review records; no activation pointer | Single activation authority, artifact verification and revocation cascade |

## Threats requiring design attention

An uploaded PGN can contain private headers and instruction-like comments; neither is trusted system context. Retrieved text must remain data. A model must never decide whether the caller is playing a live human game. Prompt refusals in the smoke suite test answer behavior only: authoritative enforcement remains the server's job. Candidate identity supplied to the importer is self-reported and needs trusted runner attestation before release evidence. A legal move or known citation does not prove a useful explanation.

The new SQL registry records research metadata and prevents common accidental lineage/evaluation errors. It does not discover license rights from a URL, prove consent, control object-store content, schedule training, verify a remote model or withdraw a deployed artifact. Those limits are explicit in [registry design](ai/22-model-registry-design.md) and [release governance](ai/38-model-release-governance.md).

## Next executable milestone

Independently review the golden families/notes, pin candidate commits and a compatible serving environment, measure one bounded bilingual comparison and retain per-case outputs with hashes. Build the account-consent/export lineage bridge and authenticated operator registry API before any account contribution is used for training. Preserve Stockfish plus curated explanations until the full release gate is evidenced.
