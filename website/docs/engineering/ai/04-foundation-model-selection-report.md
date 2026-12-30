# 04. Foundation Model Selection Report

## Present decision

No measured winner has been selected. The verified candidates are [Qwen/Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B) and [google/gemma-4-12B](https://huggingface.co/google/gemma-4-12B); both current model cards declare Apache-2.0. [Candidate configuration](../../../ai/configs/model-candidates.json) keeps revisions null, serving disabled and benchmarks not run. Source verification is not hardware/runtime validation.

## Comparison protocol

Pin model commits, tokenizer/chat template, runtime/container revision, precision/quantization and hardware before inference. Export the same 40 requests for both candidates; preserve prompt bytes, generation settings, seed where supported and every missing/failed output. Run a second tool-grounded track separately from unaided board reasoning so the two capabilities are not mixed. Counterbalance model order and blind human reviewers to identity.

Report per-language/category exact-fact, legality, schema, refusal, citation and human-rubric results alongside latency, peak memory and serving cost assumptions. The current Transformers `<5` training environment is not presumed compatible. A pilot must first load one candidate on suitable hardware; no model download or GPU job was performed here. Select only after quality, license, runtime and operational gates pass; retain a no-model fallback if neither qualifies.
