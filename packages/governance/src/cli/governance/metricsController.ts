import { executeMetricsCli } from '#metrics/repo/repoMetricsCli.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Handles `build-once-gov metrics <capture|diff>` by delegating to the core metrics CLI engine. */
export const handleMetricsCommand = (event: GovernanceCliEvent): Promise<GovernanceCliResponse> =>
  executeMetricsCli(event.rawArgs ?? event.args ?? [], event.cwd);
