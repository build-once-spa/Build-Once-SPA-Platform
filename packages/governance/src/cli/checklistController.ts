import {
  renderOperationalChecklistMarkdown,
  resolveOperationalChecklist,
} from '../pr/operationalChecklist.ts';
import { collectComplianceFiles } from '../rfc/rfcRuleEvaluator.ts';
import { getCsvFlag, getOptionalFlag } from './flagUtils.ts';
import { createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** Handles `build-once-gov render-checklist [--files a,b | --base origin/main] [--format markdown|json]`. */
export async function handleRenderChecklist(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );

  const explicitFiles = getCsvFlag(event.flags, 'files');
  const baseRef = getOptionalFlag(event.flags, 'base') ?? loaded.config.rfcScore.baseRef;
  const changedPaths =
    explicitFiles ?? collectComplianceFiles({ rootDir, baseRef });

  const resolved = resolveOperationalChecklist(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );
  const markdown = renderOperationalChecklistMarkdown(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );

  const format = getOptionalFlag(event.flags, 'format') ?? 'markdown';
  const rawText = format === 'json' ? undefined : markdown;

  return createGovSuccess(
    'Rendered operational readiness checklist',
    { changedPaths, domains: resolved.domains, markdown },
    200,
    rawText,
  );
}
