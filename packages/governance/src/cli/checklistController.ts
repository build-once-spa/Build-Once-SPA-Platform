import {
  renderConditionalBodySectionsMarkdown,
  resolveConditionalBodySections,
} from '../pr/conditionalBodySections.ts';
import {
  renderOperationalChecklistMarkdown,
  resolveOperationalChecklist,
} from '../pr/operationalChecklist.ts';
import { collectComplianceFiles } from '../rfc/rfcRuleEvaluator.ts';
import { getCsvFlag, getOptionalFlag } from './flagUtils.ts';
import { createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** Handles `build-once-gov render-checklist [--files a,b | --base origin/main] [--labels a,b] [--format markdown|json]`. */
export async function handleRenderChecklist(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );

  const explicitFiles = getCsvFlag(event.flags, 'files');
  const labels = getCsvFlag(event.flags, 'labels') ?? [];
  const baseRef = getOptionalFlag(event.flags, 'base') ?? loaded.config.rfcScore.baseRef;
  const changedPaths =
    explicitFiles ?? collectComplianceFiles({ rootDir, baseRef });
  const sectionInput = { changedPaths, labels };

  const resolved = resolveOperationalChecklist(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );

  const triggeredSections = resolveConditionalBodySections(
    sectionInput,
    loaded.config.prPolicy.conditionalPrBodySections,
  );

  const conditionalMarkdown = renderConditionalBodySectionsMarkdown(
    sectionInput,
    loaded.config.prPolicy.conditionalPrBodySections,
  );

  const checklistMarkdown = renderOperationalChecklistMarkdown(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );

  const markdown = conditionalMarkdown
    ? `${conditionalMarkdown}\n\n${checklistMarkdown}`
    : checklistMarkdown;

  const format = getOptionalFlag(event.flags, 'format') ?? 'markdown';
  const rawText = format === 'json' ? undefined : markdown;

  return createGovSuccess(
    'Rendered operational readiness checklist',
    {
      changedPaths,
      labels,
      domains: resolved.domains,
      conditionalSections: triggeredSections.map((rule) => rule.section),
      markdown,
    },
    200,
    rawText,
  );
}
