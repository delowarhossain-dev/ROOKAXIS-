# ChessMind account service and research

The account stack routes `/api/chessmind` through the authenticated platform API to a private Python worker. Postgres stores owned jobs, consent and sanitized receipts. Job leases reject stale results. Starting a human game cancels study jobs and blocks new analysis and old result delivery.

Stockfish supplies bounded MultiPV analysis; each returned continuation is replayed through legal rules. Original English/Bengali lessons provide the explanation. `trace.coachMode` identifies `verified-fallback`. The language candidate does not generate live answers.

`GET /status` exposes `policy` only for a promoted active network. `candidate` contains whitelisted research metadata, independent of promotion, and excludes private paths and weight filenames. `coach` reports experiment/evaluation status. The UI distinguishes the CNN frequency baseline from the legacy Tiny Policy's random initialization.

## Residual network

`ai/chessmind/` contains normalization, a 23-plane residual CNN with policy/mistake heads, training/evaluation and the worker. The current network has 751,121 trainable parameters. Legal-move masking prevents illegal output; that is a software constraint, not a strength measurement.

The registered CC0 sample contains 63 Lichess standard games and 3,500 normalized positions. Player names, site/event/date headers and comments are discarded; rating/time buckets remain. Games are split chronologically and FENs deduplicated globally. The private registry records the source/license, fingerprint and partition settings. Source: [Lichess database](https://database.lichess.org/), January 2013 standard games.

The three-epoch run (learning rate .001, seed 42) used 2,921 training and 579 validation positions. Top-1 agreement improved from 9.67% to 10.36%, top-3 from 19.52% to 25.56%, and cross-entropy from 3.4681 to 3.2723. On 100 engine-labelled held-out examples, mistake Brier worsened from .1411 to .15338. Promotion failed; the candidate remains experimental. These small measurements do not establish Elo, reliable mistake classification or coaching quality.

Registry, datasets, weights and reports stay in ignored `.data/chessmind-v2/`. The worker mounts this readonly. Fresh checkouts contain no weights. Use the Python environment under `ai/` and inspect `python -m chessmind.dataset --help`, `python -m chessmind.train_network --help` and `python -m chessmind.train_coach --help` before explicitly training. Worker metadata checks run with `python -m unittest discover -s tests`.

## Bilingual language experiment

`train_coach.py` adapts Qwen2.5-0.5B-Instruct with LoRA r4 on q_proj/v_proj and original fact packets. This is fine-tuning of an existing base model, not foundation-model pretraining. Reports pin its revision and dataset/golden fingerprints. Checkpoints and optimizer state stay private.

Evaluation generates held-out answers and checks structure, supplied candidate, turn, known source and language script. It flags a bounded set of unsupported tactical claims. If the structure gate becomes impossible it stops early; unevaluated examples are never counted as passed. These checks cannot establish full natural-language truthfulness. Human bilingual review remains necessary. This implementation always withholds the adapter from live serving.

## Consent and lineage

Permission starts off. Contributions require `{pgn, rights:true}` and enabled consent. The shared client also sends legacy `license`/`consent` fields. The worker strips PGN headers/comments and retains legal position/move pairs, deduplicated per account.

Withdrawal clears source content, disables model memberships and requests retraining. Re-contributing can restore eligibility for future training but never reactivates revoked model memberships. Current experiments use separately registered corpora, without automatically ingesting account contributions. An operator-approved account export and lineage/activation pipeline remains required before serving models trained on these contributions.

| Method | Route under `/api/chessmind` | Purpose |
| --- | --- | --- |
| GET | `/status` | Engine and public research metadata |
| POST | `/session` | Resolve account/guest study identity |
| POST | `/consent` | Set `{enabled}` |
| GET / POST | `/contributions` | List / contribute owned normalized games |
| DELETE | `/contributions/:id` | Withdraw an owned source |
| POST | `/analyze` | Queue `{fen,locale,intent}` |
| GET / DELETE | `/jobs/:id` | Fetch / cancel owned analysis |

See [the platform runbook](platform-runbook.md) for operations and launch boundaries. Shared tournaments/clubs, larger representative evaluation, approved contribution lineage, rollback and stronger coaching review remain release work. Model results are never official federation evaluations or automatic cheating verdicts.
