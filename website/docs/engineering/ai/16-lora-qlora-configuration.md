# 16. LoRA / QLoRA Configuration

## Candidate-specific experiment contract

The blueprint selects SFT with QLoRA as the initial adaptation approach. Treat the two candidate architectures separately: inspect the pinned model's module names and supported runtime before choosing target layers. Do not reuse the older 0.5B adapter configuration blindly. The repository's current training extra constrains Transformers below version 5; support for the new candidates is unverified and may require an isolated environment/lock update.

An initial search proposal is rank 8/16/32, alpha twice rank and dropout 0/.05, with one short pilot selected by available hardware and validation. These values are experiment candidates, not tested recommendations or an approved production configuration. Quantization type, compute dtype, double quantization, optimizer, gradient checkpointing, accumulation, context cap and exact adapter target modules must appear in the run manifest. Verify hardware support before enabling bf16 or a quantized optimizer.

## Artifact and acceptance

Store adapter configuration/weights hash, exact base/tokenizer identity, chat template, license notices and conversion instructions. A merged or quantized export is a new derived artifact needing its own evaluation. Never claim adapter ownership changes the base license.

Acceptance includes one forward/backward step, bounded VRAM measurement, save/reload equivalence and inference compatibility using the intended serving backend. Validate special tokens and tool JSON after reload. No new QLoRA configuration is activated, no weights downloaded and no GPU experiment launched in this milestone.
