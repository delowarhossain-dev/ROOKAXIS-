# 36. AI Incident Response

## Triage and containment

Treat assistance leakage, cross-account data exposure, compromised secrets/artifacts and invalid rights/consent activation as critical. Widespread timeouts/worker failures are availability incidents; isolated explanation defects still require case capture and quality review. Assign an incident lead and separate technical/privacy reviewers appropriate to the finding; these are responsibilities to appoint before launch, not an existing staffed rotation.

First stop the implicated generation/delivery path and confirm authorization still fails closed. Revoke/rotate affected credentials, quarantine suspect artifacts or switch to the last eligible fallback. Preserve request/job IDs, timestamps, version hashes, access records and minimal authorized reproduction. Do not copy private prompts into public issues or overwrite append-only evaluations to conceal a failure.

## Recovery and acceptance

Identify affected users/data/models through provenance, determine whether account withdrawal or rights revocation propagation failed, and repair the root cause. Reproduce with a regression case, rerun relevant security/quality/load checks and require independent review before reactivation. Communications and any notification obligations follow reviewed organizational/jurisdictional policy; this specification makes no legal deadline claim and sends no messages automatically.

The post-incident record states trigger, impact, containment/recovery timing, contributing conditions, evidence limits and owned follow-up tasks. Acceptance is a tabletop plus technical drill covering live-game race, forged artifact, leaked worker secret and unavailable model. Actual on-call routing, emergency activation controls and notification procedures are unresolved launch dependencies. Existing local runbooks support service diagnosis but do not constitute a completed production incident program.
