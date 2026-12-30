# ChessMind: 40-document engineering specification

These numbered documents correspond one-for-one to the supplied AI blueprint. They are implementation contracts, not claims that every service or model already exists. [AI audit](../ai-audit.md) records current evidence; [foundation delivery](../README.md) records exactly what was added. Roles below are proposed responsibilities for a future team, not assertions that reviewers have been appointed.

| # | Required document | Status |
| --- | --- | --- |
| 01 | [AI Product Requirements Document](01-ai-product-requirements.md) | Existing study + specified model product |
| 02 | [AI System Architecture](02-ai-system-architecture.md) | Existing worker + target orchestration |
| 03 | [ChessMind Model Specification](03-chessmind-model-specification.md) | Contract; candidates withheld |
| 04 | [Foundation Model Selection Report](04-foundation-model-selection-report.md) | Sources checked; comparison not run |
| 05 | [Chess Move Model Research Specification](05-chess-move-model-research.md) | Experimental research |
| 06 | [AI Agent Architecture](06-ai-agent-architecture.md) | Specified |
| 07 | [Chess Tools API Specification](07-chess-tools-api.md) | Offline typed tools + existing engine |
| 08 | [RAG Architecture](08-rag-architecture.md) | Lexical prototype; vector target |
| 09 | [Knowledge Base Specification](09-knowledge-base-specification.md) | Original notes; expert review pending |
| 10 | [Dataset Registry Specification](10-dataset-registry-specification.md) | DDL foundation |
| 11 | [Dataset License & Provenance Policy](11-dataset-license-provenance-policy.md) | Policy + metadata gates |
| 12 | [Chess PGN Processing Specification](12-chess-pgn-processing.md) | Existing validator + target pipeline |
| 13 | [Chess Position Encoding Specification](13-chess-position-encoding.md) | Rules facts + research contract |
| 14 | [Model Training Specification](14-model-training-specification.md) | Planned; no new research training experiment |
| 15 | [SFT Training Plan](15-sft-training-plan.md) | Planned |
| 16 | [LoRA/QLoRA Configuration](16-lora-qlora-configuration.md) | Planned for new candidates |
| 17 | [Preference Optimization Specification](17-preference-optimization.md) | Deferred experiment |
| 18 | [Reinforcement Learning Research Plan](18-reinforcement-learning-research.md) | Deferred experiment |
| 19 | [Model Serving Specification](19-model-serving-specification.md) | Existing CPU worker; LLM target |
| 20 | [GPU Infrastructure Specification](20-gpu-infrastructure.md) | Sizing/acceptance plan |
| 21 | [AI Database ERD](21-ai-database-erd.md) | Implemented research DDL |
| 22 | [Model Registry Design](22-model-registry-design.md) | DDL; activation missing |
| 23 | [Model Evaluation Framework](23-model-evaluation-framework.md) | Offline harness and dashboard |
| 24 | [Chess Benchmark Specification](24-chess-benchmark-specification.md) | 20 original families |
| 25 | [Bengali-English Benchmark Specification](25-bengali-english-benchmark.md) | 40 paired cases; human review pending |
| 26 | [Player Intelligence Specification](26-player-intelligence.md) | Specified |
| 27 | [AI Coach UX Specification](27-ai-coach-ux.md) | Existing fallback + target |
| 28 | [Game Review Specification](28-game-review-specification.md) | Existing tools + target durable review |
| 29 | [Puzzle Generation Specification](29-puzzle-generation.md) | Specified; no publication |
| 30 | [Fair Play AI Specification](30-fair-play-ai-specification.md) | Existing server gate + policy |
| 31 | [AI Security Threat Model](31-ai-security-threat-model.md) | Audit/design |
| 32 | [Training Data Privacy Policy](32-training-data-privacy-policy.md) | Existing withdrawal + required bridge |
| 33 | [AI API Documentation](33-ai-api-documentation.md) | Exact existing routes + proposals |
| 34 | [Model Monitoring Specification](34-model-monitoring.md) | Operational contract |
| 35 | [Model Deployment & Rollback Plan](35-model-deployment-rollback-plan.md) | Specified; no rollout |
| 36 | [AI Incident Response](36-ai-incident-response.md) | Operator runbook design |
| 37 | [Human Review and Escalation Policy](37-human-review-escalation.md) | Review rubrics and ownership |
| 38 | [Model Release Governance](38-model-release-governance.md) | Evidence gates; no approved model |
| 39 | [AI Research Roadmap](39-ai-research-roadmap.md) | Dependency-ordered milestones |
| 40 | [AI Technical Debt Register](40-ai-technical-debt-register.md) | Prioritized open work |

Maintain the files with code changes. Update a status only when a linked artifact/test demonstrates the behavior; a research result must retain dataset, code and model identity, limits and failed slices.
