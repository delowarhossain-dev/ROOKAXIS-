# 11. Dataset License & Provenance Policy

## Eligibility decision

Every ingested artifact needs an identified source, acquisition date, immutable source/manifest hashes, license text/reference, rights basis, permitted purposes, retention/deletion terms and named reviewer. Public availability does not establish training or redistribution rights. Review code, model weights, game records, annotations and derived labels separately. Unresolved rights keep `training_allowed=false` and `evaluation_allowed=false`; technical parsing success cannot override the decision.

Migration 002 records `original`, `public-license` or `separately-authorized` rights, approval and partition. It deliberately provides no account-consent rights shortcut. The original golden cases declare CC0-1.0; their chess and bilingual quality reviews remain pending. Existing notes are original repository material, not scraped chess books. [Dependency review](../dependency-review.md) separates Maia code from unresolved weight-specific permissions and records engine obligations without assuming subprocess isolation settles licensing.

## Operating contract and acceptance

The future importer stages private objects, computes hashes, quarantines unknown rights, obtains review, then writes a versioned manifest. A change to content, license or provenance creates a new version. Record attribution and redistribution notices alongside each distributable artifact. Rights revocation disables new exports and routes affected model versions to a release review; account withdrawal additionally follows [privacy](32-training-data-privacy-policy.md).

Acceptance: an unreviewed, revoked or golden dataset cannot become training lineage; an export can be traced to exact records and license evidence; an operator can identify affected artifacts without exposing player identities. SQL metadata gates exist, while importer, authenticated reviewers and end-to-end revocation remain implementation work.
