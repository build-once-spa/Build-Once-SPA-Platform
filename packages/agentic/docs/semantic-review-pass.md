# Deterministic + Semantic Review Pass (`semantic-review`)

## Problem Solved

Model-only code reviews are non-deterministic, can hallucinate file references, and risk substituting opaque prose for quantitative metrics. `semantic-review-pass` enforces **deterministic measurement first**: high-gravity modules and bounded diff snippets are ranked and hashed into a `DeterministicEvidencePacket` before any model review runs, and model outputs are schema-validated against the packet's `evidenceId`s and a versioned rubric.

## Pipeline Architecture

```mermaid
flowchart LR
  M["Module Metrics & Diffs"] --> S["selectDeterministicEvidence"]
  S --> P["DeterministicEvidencePacket (1.0.0)"]
  R["Versioned Rubric Registry"] --> Run["runSemanticReviewPass"]
  P --> Run
  Port["Injectable SemanticReviewerPort"] --> Run
  Run --> V["Schema & Leak Validator"]
  V --> Out["SemanticReviewPassResult + AuditLog"]
```

## Schema Versioning & Compatibility (`1.0.0`)

- **Current version:** `SEMANTIC_REVIEW_SCHEMA_VERSION = '1.0.0'`
- **Exported JSON Schemas:** `SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA` and `SEMANTIC_REVIEW_RESULT_JSON_SCHEMA`
- **Compatibility rules:**
  - Additive optional fields are minor/patch compatible within `1.0.x`.
  - Breaking structural changes or removed required fields increment the major version (`2.0.0`) and fail closed in `validateEvidencePacket` / `validateSemanticReviewResult`.
  - Deterministic metrics (`metrics` in `DeterministicEvidencePacket` and `deterministicMetrics` in `SemanticReviewAuditLog`) remain the sole source of truth for quantitative scores.

## Programmatic API

```ts
import { runSemanticReviewPass, selectDeterministicEvidence } from '@build-once-spa/agentic';

const result = await runSemanticReviewPass({
  targetRef: 'pr-415',
  modules: [
    { path: 'packages/agentic/src/router/resolveAgentTarget.ts', loc: 140, churn: 8, exportedSymbols: 4 },
  ],
  rubricId: 'architecture-risk',
  reviewer: myReviewerPort,
});
```

## CLI Usage & Exit Codes

```bash
build-once-agentic semantic-review --list-rubrics --json
build-once-agentic semantic-review --input modules.json --select-only --json
build-once-agentic semantic-review --input modules.json --rubric architecture-risk --out review.json --json
```

| Exit Code | Meaning |
| :--- | :--- |
| `0` | Success (`--list-rubrics`, `--select-only`, or validated `runSemanticReviewPass`) |
| `1` | Fail-closed error (`UNCONFIGURED_REVIEWER`, `UNKNOWN_RUBRIC`, `SCHEMA_VALIDATION_FAILED`, `SECRET_OR_PATH_LEAK`, `REVIEWER_EXECUTION_FAILED`) |
| `2` | Usage error (missing `--input`, missing file, invalid CLI flag or JSON input) |
