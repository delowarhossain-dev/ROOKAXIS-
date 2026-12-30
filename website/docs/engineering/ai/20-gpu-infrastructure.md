# 20. GPU Infrastructure Specification

## Capacity decision

No GPU purchase, rental or sizing claim is approved by this milestone. Select hardware using measured candidate architecture, dtype/quantization, actual context length, KV cache, optimizer/adapter states, batch/concurrency and runtime workspace. Parameter count alone cannot establish fit. Keep CPU Stockfish capacity independent from LLM GPU availability so study fallback remains useful.

For each proposed worker record accelerator model/count and VRAM, CPU/RAM/storage, driver/CUDA/runtime/container hashes, region, isolation, price/time cap and artifact access policy. Training and inference use separate resource pools and credentials. Private artifacts use encrypted transport/storage, checksum verification and minimal scoped access; cache eviction must not remove evidence required to reproduce a release.

## Provisioning and acceptance

Start with a time-bounded compatibility probe after exact revisions/licenses are reviewed: load, tokenize, generate schema-valid output, measure peak memory, then save/reload an adapter if training is planned. Sweep representative context and concurrency, including long Bengali input; record throughput, p50/p95 latency, failures and headroom. Enforce admission limits before scaling replicas.

Autoscaling uses queue age and safe memory capacity, with cold-start and artifact-fetch duration included. Budget alerts and stop conditions belong to the run controller. Acceptance requires repeatable bounded results, restart/timeout behavior and CPU fallback during GPU loss. Infrastructure-as-code, GPU monitoring and an operational inference cluster are specified, not deployed here.
