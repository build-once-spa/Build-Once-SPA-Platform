import type { SessionTelemetryRecord } from './telemetryTypes.ts';

/** Empirical cost/quota advisory emitted by `evaluateTelemetryAdvisories` (`RFC-006 §3.5`, `RFC-007 Ch.02 §4.4`). */
export interface TelemetryAdvisory {
  readonly code: 'LOW_SUBSCRIPTION_QUOTA' | 'MECHANICAL_C2_OVERBURN' | 'HIGH_HANDBACK_REWORK';
  readonly severity: 'warn' | 'action';
  readonly evidence: string;
  readonly recommendation: string;
}

/** Optional live quota thresholds supplied to `evaluateTelemetryAdvisories`. */
export interface TelemetryAdvisoryOptions {
  readonly agyRemainingPct?: number;
  readonly lowQuotaThresholdPct?: number;
}

/** Evaluates recorded session telemetry and live quota signals to produce grounded `C0`/`C1` offload advisories. */
export function evaluateTelemetryAdvisories(
  records: readonly SessionTelemetryRecord[],
  options: TelemetryAdvisoryOptions = {},
): readonly TelemetryAdvisory[] {
  const advisories: TelemetryAdvisory[] = [];
  const lowThreshold = options.lowQuotaThresholdPct ?? 40;

  if (options.agyRemainingPct !== undefined && options.agyRemainingPct <= lowThreshold) {
    advisories.push({
      code: 'LOW_SUBSCRIPTION_QUOTA',
      severity: options.agyRemainingPct <= 20 ? 'action' : 'warn',
      evidence: `Subscription quota at ${options.agyRemainingPct}% (threshold <= ${lowThreshold}%).`,
      recommendation: 'Offload public-oss executor/mechanical turns via `build-once-agentic handoff --to freebuff --data public-oss` or private-repo mechanical turns via `--to aider --data private-repo`.',
    });
  }

  if (records.length === 0) return advisories;

  const c2Records = records.filter((r) => r.costClass === 'C2');
  const mechanicalC2 = c2Records.filter(
    (r) => r.taskClass === 'docs-only' || r.taskClass === 'read-only-audit' || r.filesTouchedCount <= 2,
  );
  const mechanicalRatio = c2Records.length > 0 ? mechanicalC2.length / c2Records.length : 0;

  if (c2Records.length >= 2 && mechanicalRatio > 0.3) {
    const pct = Math.round(mechanicalRatio * 100);
    advisories.push({
      code: 'MECHANICAL_C2_OVERBURN',
      severity: 'warn',
      evidence: `${mechanicalC2.length}/${c2Records.length} (${pct}%) C2 subscription sessions were docs/audit/small-mechanical tasks.`,
      recommendation: 'Route mechanical/docs turns to C0/C1 via `build-once-agentic route --role mechanical --data public-oss --compact`.',
    });
  }

  const totalHandbacks = records.reduce((sum, r) => sum + r.handbackCount, 0);
  const avgHandbacks = totalHandbacks / records.length;
  if (avgHandbacks >= 2) {
    advisories.push({
      code: 'HIGH_HANDBACK_REWORK',
      severity: 'warn',
      evidence: `Average ${avgHandbacks.toFixed(1)} handbacks/session across ${records.length} recorded run(s).`,
      recommendation: 'Tighten active L2 context with `build-once-agentic context render-profile --profile <taskClass>` and require Turn-1 CONTEXT_ECHO.',
    });
  }

  return advisories;
}
