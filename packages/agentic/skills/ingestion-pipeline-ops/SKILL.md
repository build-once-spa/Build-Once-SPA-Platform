---
name: ingestion-pipeline-ops
description: >-
  Operates and hardens automated data and metadata ingestion pipelines with
  schema validation, idempotent upserts, dead-letter isolation, backpressure,
  and replay verification. Use when building or debugging ETL/sync pipelines.
---

# Ingestion Pipeline Operations & Hardening

## 1. Pipeline Reliability Invariants

1. **Validate at ingress:** Reject malformed records with explicit schema errors (`field`, `reason`, `recordId`) before writing downstream state; never silently coerce or drop invalid payloads.
2. **Idempotent writes:** Key every upsert/artifact by deterministic content hash or natural composite key so retries and replays never duplicate rows or corrupt state.
3. **Dead-letter isolation:** Route poison records to a structured quarantine store with failure metadata rather than stalling the entire batch or crashing the worker.

## 2. Backpressure, Checkpointing & Replay

- **Bounded concurrency:** Enforce explicit batch sizes, queue watermarks, and per-request timeouts (`AbortSignal.timeout`) so upstream rate limits trigger backoff instead of OOM.
- **Atomic checkpoints:** Advance cursor/offset checkpoints only after durable downstream commit succeeds.
- **Operational checks:** Emit structured counters (`scanned`, `accepted`, `deduplicated`, `quarantined`, `durationMs`) with zero raw PII or credentials in logs, and test replay on fixture batches covering partial failures.
