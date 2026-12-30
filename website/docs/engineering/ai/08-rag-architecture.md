# 08. RAG Architecture

## Foundation and target

The implemented prototype is `chessmind/retrieval.py`: Unicode-normalized lexical BM25 over the six existing original bilingual notes. It returns note ID/title/text/score, locale, corpus version and abstention when no term matches. Bengali combining marks remain grouped. Scores rank lexical relevance; they do not express truth, cross-language equivalence or confidence in a chess move. The serving worker still chooses its curated note by intent; this prototype is offline.

The target ingestion pipeline versions source/license/reviewer, segments original or authorized material, computes chunk hashes and stores metadata in PostgreSQL. Introduce pgvector only after selecting a pinned embedding model and measuring bilingual retrieval against a labeled query set. Preserve exact source text/span and separate retrieval from generation. Apply tenant/visibility filtering before ranking and citation delivery, not after exposing candidates.

## Acceptance

Evaluate recall@k, source precision, language slices and empty-query/unanswerable abstention using reviewed labels. Prompt-injection text remains quoted data. Cache keys include corpus/embedding/chunking version, locale and authorization scope; withdrawal invalidates affected cache entries. No external book/game annotation corpus is licensed by simply importing it into the index.
