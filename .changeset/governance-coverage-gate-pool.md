---
"@build-once-spa/governance": minor
---

Pool `coverage-gate` stateless unit tests across `os.availableParallelism()` workers using `--test-isolation=none --test-shard=i/N`, isolate configured `isolatedTests` in a `--test-isolation=process` bucket, and aggregate unified `NODE_V8_COVERAGE` totals against RFC-001 §10.4 thresholds.
