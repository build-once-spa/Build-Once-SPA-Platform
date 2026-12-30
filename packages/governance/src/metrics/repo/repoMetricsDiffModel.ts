import type { MetricsSchemaVersion } from '../types.ts';
import type { RepoMetricsSnapshot } from './repoMetricsModel.ts';

/** Numeric Before vs. After delta for a single metric key. */
export interface MetricNumericDelta {
  readonly before: number;
  readonly after: number;
  readonly delta: number;
  readonly deltaPct: number | null;
}

/** Before vs. After comparison entry for a single repository key. */
export interface RepoMetricsDiffEntry {
  readonly repoKey: string;
  readonly status: 'matched' | 'added' | 'removed';
  readonly before?: RepoMetricsSnapshot;
  readonly after?: RepoMetricsSnapshot;
  readonly metrics: Readonly<Record<string, MetricNumericDelta>>;
}

/** Schema-validated Before vs. After diff report across captured repositories. */
export interface RepoMetricsDiffReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly comparedAt: string;
  readonly entries: readonly RepoMetricsDiffEntry[];
}
