# Anti-Metrics & Fairness Guardrails

Deterministic, schema-validated guardrails (`schemaVersion: "1.0"`) for engineering metrics and calibration reporting.

## Rules Enforced

1. **No whole-file legacy quality penalty (`WHOLE_FILE_LEGACY_PENALTY`):** Legacy files may only be penalized on `changed-lines` scope.
2. **No commit-count-only or single-metric ranking (`SINGLE_METRIC_RANKING`):** Calibrated level decisions require at least two distinct `MetricSignalKind` signals and never `commit-count` alone.
3. **No punitive collaboration/departure scoring (`PUNITIVE_COLLABORATION_SCORE`):** Support, collaboration, and departure events cannot carry positive `punitivePenaltyApplied`.
4. **Two consecutive qualifying periods (`INSUFFICIENT_PERIODS`):** Calibrated level decisions require `consecutiveQualifyingPeriods >= minConsecutivePeriodsForLevelDecision` (default `2`).
5. **Coaching vs. calibrated isolation (`COACHING_CONTAMINATION`):** Raw coaching anchors (`coaching-raw`) must never be mixed into `calibrated-official` evaluations.

## Programmatic API

```ts
import { evaluateAntiMetricsGuardrails, validateAntiMetricsInput } from '@build-once-spa/governance';

const input = validateAntiMetricsInput(rawJson);
const report = evaluateAntiMetricsGuardrails(input);
```

## CLI Usage

```sh
build-once-gov anti-metrics-guardrails --input payload.json --json report.json --md report.md
```

- Exit `0`: Guardrails passed (or `enabled: false` opt-out).
- Exit `1` (`statusCode: 422`): One or more fairness violations detected.
- Exit `2` (`statusCode: 400`): Missing/invalid input or `AntiMetricsValidationError`.

## Configuration & Precedence

CLI flags (`--min-periods <n>`, `--disabled`) override `input.config`, which overrides `DEFAULT_ANTI_METRICS_CONFIG`.
