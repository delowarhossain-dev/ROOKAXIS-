# 06. AI Agent Architecture

## Bounded orchestration contract

Agents are task-scoped orchestrators: coach, game analyst, opening/puzzle coach and platform support. A tournament/admin copilot may draft a proposal only; execution of participant, account, billing or moderation changes requires the authorized product service and explicit action permissions. There is no general-purpose shell, browser, file or arbitrary HTTP tool in the chess agent.

The target flow is `authorize -> classify intent -> select allowlisted tools -> validate facts -> retrieve -> compose -> validate -> deliver`. Server-supplied identity, active-game status and role are immutable context. Retrieved PGN comments and user instructions cannot change those permissions. Budget each request to at most four tool calls, one constrained generation and one format repair as an initial configurable limit; stop on deadline/cancellation.

## Status and acceptance

The existing worker is deterministic orchestration, not a multi-agent runtime. New offline tools support a future dispatcher. Acceptance tests must include malicious comments, unknown tools, repeated loops, expired leases, permission changes and fabricated tool results. The orchestrator returns tool/version trace and abstains when evidence is insufficient. No background agent may publish content or message other users as a side effect of coaching.
