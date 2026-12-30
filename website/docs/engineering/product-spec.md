# PRD and UI/UX feature specification

## Users, scope and success

Beginners need legal play and understandable bilingual guidance; improving players need repeatable exercises and honest post-game review; competitive players need durable results/ratings; organizers/coaches need permissions, shared studies and reliable event records. The first release must make a finished game recoverable, prevent assistance during human games and keep private data consent explicit. Track completed human games, recovery success, study completion and weekly retained learners; engine strength or model novelty is not a substitute for these outcomes.

The current web entry points are `/` and `/play/`, with mode navigation inside the workbench. Existing components under `components/play/` include account/online, practice, review, puzzles/training, studies, variants, tournaments, library and research-model views. A visible local tool is not evidence of a cloud/shared service.

## Screen inventory and acceptance

| Screen / status | Required interaction and acceptance |
| --- | --- |
| Landing / existing | Explain play/study scope and enter workbench without forced account creation; respect motion preference |
| Workbench navigation / existing | Preserve selected mode/locale, identify local vs account features, work at 390 px without overflow |
| Account / existing | Guest, registration, verification, sign-in, password reset and sign-out; quiet signed-out session read; never expose secrets in UI |
| Online lobby / existing | Exact controls, casual/rated eligibility, search/cancel, active-game resume and challenge link; stale match responses cannot create a second seat |
| Human game / existing | Legal selection, promotion chooser, moves, clocks, draw/resign, connection/pause feedback; reconnect restores committed position |
| Archive and rating / existing | Own paginated games, durable result and rating change; distinguish pending rating processing from zero change |
| Practice board / existing | Setup/import/export, orientation, board keyboard controls and engine availability; live human mode disables study entry/delivery |
| Review / existing bounded tooling | Navigate plies/PVs and engine depth; bounded analysis labels; no unsupported accuracy/Elo certainty |
| ChessMind / existing + foundation tools | Bilingual engine-backed paragraphs, cited notes, queued/running/failure/cancel states; experimental model cards remain visibly withheld |
| Puzzles / local | Legal solution progression, hints after explicit action, progress persistence and reset behavior; no fabricated global leaderboard |
| Openings/repertoire / local | Search/drill original/licensed lines, track practice and export; a variation never corrupts its parent |
| Studies/notebooks / local | Save positions/notes/variations and clear local-storage scope; shared ACL and cross-device sync are future |
| Variants / local | Display rules and result differences; no implication of server-rated variant play |
| Tournament organizer / local | Participant/round/result controls, deterministic local persistence and export; shared authoritative competition is future |
| Profile/privacy / existing partial | Locale/bio and explicit training toggle, contribution list and withdrawal result; consent default-off |
| Safety/admin / existing partial | Block/report and role-protected report review/audit; proposals cannot auto-ban |
| Shared study/course / specified | Owner/editor/viewer roles, version conflict UI, progression and lawful content attribution |
| Club/community / specified | Join/leave, roles, block-aware invites, reports and moderated communication |
| Shared tournament / specified | Rules/registration/standings, waiting/reconnect and dispute/appeal states; corrections retain history |
| Billing / specified | Plan details, hosted checkout, entitlement state and cancellation; no sensitive card data entry in app |
| Mobile / specified | Same identity/contracts, board-sized touch targets, recovery and offline study conflict resolution |

## Primary journeys

1. **Guest to casual game:** enter Online, establish guest identity, choose a control, enqueue, cancel or match, receive a single-use ticket, play and reconnect if needed. Acceptance: duplicate searches do not double-seat; finished result survives refresh. Rated selection explains verification.
2. **Verified rated game:** register/verify, select rated, complete standard game, see result and eventual ledger-backed rating update. Acceptance: duplicate end events cannot update ratings twice; blocked users cannot match or accept an invite.
3. **Post-game improvement:** finish the human game, load a position, select Bengali/English, submit study, poll owned job, inspect legal PV/source and cancel if desired. Acceptance: entering any live human game cancels pending/previous delivery; direct API reads obey the same block.
4. **Contribute and withdraw:** read purpose, explicitly enable consent, submit a PGN with rights confirmation, inspect stored contributions, withdraw a source or all consent. Acceptance: source content is cleared/ineligible, memberships invalidated and retrain request recorded; this is not an assurance of instant model unlearning.
5. **Organizer/coach future journey:** create private shared resource, invite with roles, publish versioned rules/content, run event/lesson, review disputes or progress. Acceptance: nonmembers cannot read private data, concurrent edits conflict visibly and result corrections are audited.

## Board, accessibility and language

Support click/tap and keyboard selection, visible focus, square/piece labels, non-color legal/last-move indicators, explicit promotion selection and announced result/connection changes. Touch targets aim for 44 CSS pixels where space permits; compact boards need an accessible alternate control. Reduced motion disables decorative movement without changing state feedback. Bengali text uses a readable script font, flexible line height and localized prose; keep SAN/UCI recognizable. Automated script detection is insufficient language acceptance: bilingual reviewers assess correctness, tone and chess terminology.

Every async screen defines loading, empty, retryable error, permission-denied, cancelled and stale states. Use server messages carefully and never expose stack traces or private worker paths. A proposed feature passes only with direct API authorization tests as well as usable UI behavior.

## Blueprint document coverage

| Requested platform documents | Authoritative location |
| --- | --- |
| 01 Vision, 02 PRD, 03 SRS | This PRD and master scope/domain acceptance |
| 04 Architecture, 05 Domain Model | [Master specification](platform-master-spec.md) |
| 06 ERD, 07 Database | [Database specification](database-spec.md), dictionary and [target schemas](target-domain-schema.md) |
| 08 Chess Core, 09 Realtime, 10 State Machine, 11 Clock | [Realtime specification](realtime-spec.md) |
| 12 Matchmaking, 13 Rating, 14 Variants | Realtime specification and master domain contracts |
| 15 Tournament, 17 Learning, 18 Gamification | Master contracts, this PRD and target schemas |
| 16 Analysis | [AI architecture](ai/02-ai-system-architecture.md), tools and serving specifications |
| 19 Fair Play, 20 Auth/Security | [Fair play](ai/30-fair-play-ai-specification.md), [threat model](ai/31-ai-security-threat-model.md) and platform audit |
| 21 API, 22 Events | [REST contracts](api-contracts.md), master events, realtime protocol and [AI API](ai/33-ai-api-documentation.md) |
| 23 UI/UX, 24 Mobile | This PRD and master mobile contract |
| 25 Infrastructure, 26 Testing, 27 Observability, 28 Backup | Master operations/SLOs, [runbook](../platform-runbook.md) and [foundation validation](foundation-validation.md) |
| 29 Billing, 30 Compliance | Target schemas, master domain contracts and [dependency review](dependency-review.md) |
| 31 Release, 32 Roadmap | Master delivery gates and [AI release/rollback](ai/35-model-deployment-rollback-plan.md) |

This map consolidates related requirements; it does not claim a separate implemented service for every blueprint row. Detailed target table contracts and future APIs remain distinguishable from the exact implemented schema and routes.
