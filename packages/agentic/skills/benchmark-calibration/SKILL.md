---
name: benchmark-calibration
description: >-
  Calibrates performance microbenchmarks, startup timing checks, and E2E
  latency assertions with warm-up isolation, percentile bounds, and variance
  guards. Use when authoring or stabilizing performance gates in CI or device
  labs.
---

# Benchmark & Latency Gate Calibration

## 1. Experimental Hygiene

1. **Separate warm-up from steady-state:** Discard cold JIT/module-load iterations before recording steady-state samples; measure cold-start separately when testing boot timing.
2. **Pin environment variables:** Record Node version, CPU/memory constraints, bundle mode (`production` vs `development`), and network throttling profile alongside every sample.
3. **Control variance:** Run deterministic iteration counts (`>= 20` samples for microbenchmarks, `>= 5` runs for browser E2E) and report `p50`, `p95`, and `max` rather than single-run averages.

## 2. Threshold Calibration & CI Stability

- **Avoid brittle wall-clock constants:** Prefer relative ratios (e.g., cached vs uncached), allocation/layout-shift counts (`0.00 CLS`), or generously buffered upper bounds derived from `p95 + 3 * stddev` on shared CI runners.
- **No silent threshold loosening:** When a regression gate trips, inspect the flamegraph, bundle size diff, or main-thread long tasks first; only recalibrate thresholds with before/after measurements documented in the PR.
- **Regression harness:** Keep benchmark fixtures deterministic, zero-network where possible, and reproducible via a single CLI script.
