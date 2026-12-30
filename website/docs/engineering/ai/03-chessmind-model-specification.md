# 03. ChessMind Model Specification

## Language model contract

A ChessMind language candidate adapts a pinned base model through a separately versioned adapter or merged artifact. Its manifest records base repo/40-character revision/license, tokenizer/chat template, adapter hash, code/config, approved datasets and evaluation reports. It explains supplied verified facts and cited notes; it may propose a move only when tools validate it. Numeric engine scores and mate claims require attached engine evidence.

The evaluation response schema is exactly `action`, `locale`, `position`, `candidate`, `sourceIds`, `explanation`; [framework](23-model-evaluation-framework.md) defines semantics. It is an offline scoring contract, not the current worker response shape. Production responses also need model/engine/source version and fallback status without exposing private paths.

## Status and gate

Current serving uses curated text. Earlier CNN/LoRA research remains withheld; no new candidate is active. Invalid JSON, unsupported citations, illegal lines or wrong locale cause constrained retry within a fixed budget, then verified fallback. Model lead acceptance requires reproducible artifact loading, zero hard safety/legality failures on the release set and independent explanation review; parameter count or a successful training loss alone is insufficient.
