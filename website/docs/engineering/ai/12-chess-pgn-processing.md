# 12. Chess PGN Processing Specification

## Existing and target parsing

The private worker accepts a PGN string of at most 200,000 characters, iterates at most 50 games and records at most 2,000 pre-move `{fen,move}` positions. It rejects reported parser errors, unsupported variants, invalid initial boards and illegal mainline moves. It stores neither player headers nor comments in contributions. This bounded validator is not a bulk corpus processor: extra games/positions can be omitted, and successful parsing alone does not prove complete source consumption.

The research importer must retain a source hash and parser version, report parsed/rejected/truncated counts explicitly, and reject silent truncation for a version declared complete. Permit standard chess only in v1. Honor lawful `SetUp`/`FEN`; validate every branch if variations are retained. Preserve result provenance and distinguish resignation/time outcomes from board-terminal labels. Strip names, comments, URLs and identifiers before training unless separately reviewed and necessary.

## Dataset contract and acceptance

Output Parquet is proposed, with source/game/group ID, ply, normalized FEN, legal UCI move, result provenance, locale/content references and preprocessing revision. Keep game families and transpositions from leaking across train/validation/test using both game grouping and canonical position deduplication. Preserve original bytes privately for approved retention only.

Acceptance uses malformed multi-game PGNs, invalid setup, legal special moves, duplicate games, variations, terminal continuation and cap boundaries. Reprocessing the same source/config produces the same manifest and split. Bulk importer, complete-consumption checks and Parquet export are specified rather than implemented by this milestone.
