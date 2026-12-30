# 31. AI Security Threat Model

## Trust boundaries

Untrusted inputs include browser requests, PGNs, retrieved text, candidate output and artifact manifests. Trusted decisions remain in authenticated API authorization, PostgreSQL transactions and verified chess libraries. The worker secret permits service access; it is not end-user authorization. A language model has no account credentials, write SQL, shell, arbitrary file/URL tool, game mutation or moderation permission.

| Threat | Required control and evidence |
| --- | --- |
| Live-assistance bypass / stale cache | Derive active game server-side; recheck at dispatch/delivery; race tests |
| Prompt injection in notes/PGN | Treat content as quoted data; allowlisted tools, strict schema and bounded loop |
| Cross-account job/data read | Ownership in each query; generic missing response; direct API tests |
| Artifact/path substitution | Private allowlisted artifact resolver, pinned hashes, no client path inputs |
| Resource exhaustion | Body/token/line/concurrency/deadline quotas, queue backpressure and process limits |
| Secret or personal-data leakage | Minimal prompt context, redaction, scoped logs and access-controlled evidence |
| Forged evaluation / registry approval | Authenticated roles, artifact verification, immutable evidence and independent review |

## Status and acceptance

Existing account ownership/live-game controls, authenticated worker and bounded engine are present. Offline tools reject unknown fields and expose no path/network actions. Research DDL has metadata checks but no operator auth/RLS or serving activation. Root extension/local engine, new GPU runtime, supply chain and prompt-injection red-team coverage remain launch work.

Acceptance exercises malicious source text, null/oversized/incorrect types, hidden live requests, forged model metadata, stale worker tokens and unavailable dependencies. Fail closed for eligibility/identity uncertainty; fall back for explanation unavailability only after eligibility succeeds. Record findings by exploitable behavior and owner, not by model assurances.
