# 10. Dataset Registry Specification

## Implemented metadata contract

Migration 002 defines dataset identity separately from immutable versions. A version records content/manifest SHA-256, source and license references, provenance object, rights basis, record count, partition, reviewer/time and separate training/evaluation eligibility. New versions are pending and ineligible by default. `golden`/`test` never train; lineage inserts require current approval and matching train/validation partition. Content/provenance fields cannot be rewritten under an existing version.

Research data operator roles and CRUD/import APIs are not implemented. A metadata row alone does not approve data, validate a license or verify a remote object. Use private content-addressed storage and hash verification in the future importer. [DDL dictionary](../database-reference.md) is the precise schema reference.

## Required next transaction

An account-data export must pin each source ID, consent revision, source hash and export membership in one coordinated flow. It must recheck withdrawal at training start and model activation. Until this bridge exists, use only separately reviewed original/public-license research data. Acceptance includes duplicate versions, missing reviewer, invalid hashes, protected partitions, revoked lineage and concurrent eligibility checks on native PostgreSQL before operational use.
