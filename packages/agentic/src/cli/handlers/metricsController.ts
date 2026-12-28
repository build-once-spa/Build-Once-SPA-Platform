import { executeMetricsCli } from '@build-once-spa/governance/metrics';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

/** Handles `build-once-agentic metrics <capture|diff>` by delegating directly to `@build-once-spa/governance/metrics`. */
export const handleAgenticMetrics = (event: AgenticCliEvent): Promise<AgenticCliResponse> =>
  executeMetricsCli(event.rawArgs ?? event.args ?? [], event.cwd);
