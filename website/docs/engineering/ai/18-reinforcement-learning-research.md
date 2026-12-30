# 18. Reinforcement Learning Research Plan

## Research boundary

GRPO/RL is a later research branch after baseline, SFT and preference evidence. Keep language-coaching optimization separate from chess-policy self-play. Rewarding a coach for engine move agreement alone encourages confident answers and does not measure teaching quality. Reward components must distinguish legal structure, grounded facts, citation, correct refusal, uncertainty and human comprehensibility.

Use immutable, reviewed task families independent of golden/test. All executable verification runs in bounded allowlisted tools; a model cannot execute code, alter a verifier or modify its reward data. Log reward component values and detect exploitation such as empty refusals on every task, repeated citation tokens and copying tool output without explanation. Cap steps, tool calls, sequence length, wall time and spend in the experiment manifest.

## Neural self-play and acceptance

Any original chess-policy experiment needs rules-tested action encoding, independent games, declared opponent versions and time controls, confidence intervals and reproducible seeds. Do not convert synthetic accuracy or agreement into Elo. Keep Maia/Lc0 artifacts subject to exact weight rights and integration review.

Acceptance requires a predeclared objective, held-out comparison, reward-hacking adversarial review and independent human evaluation. An increase in training reward cannot promote a model. This milestone adds no RL loop, self-play service or trained RL artifact; [roadmap](39-ai-research-roadmap.md) makes the dependency gates explicit.
