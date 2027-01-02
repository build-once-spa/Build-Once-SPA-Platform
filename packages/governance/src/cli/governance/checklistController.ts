import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { renderConditionalBodySectionsMarkdown, resolveConditionalBodySections } from '#pr/conditionalBodySections.ts';
import { renderOperationalChecklistMarkdown, resolveOperationalChecklist } from '#pr/operationalChecklist.ts';
import { collectComplianceFiles } from '#rfc/rfcRuleEvaluator.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Handles `build-once-gov render-checklist [--files a,b | --base origin/main] [--labels a,b] [--format markdown|json]`. */
export const handleRenderChecklist = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG),
  );

  const explicitFiles = getCsvFlag(event.flags, 'files');
  const labels = getCsvFlag(event.flags, GOV_CLI_FLAG.LABELS) ?? [];
  const baseRef = getOptionalFlag(event.flags, GOV_CLI_FLAG.BASE) ?? loaded.config.rfcScore.baseRef;
  const changedPaths =
    explicitFiles ?? collectComplianceFiles({ rootDir, baseRef });
  const sectionInput = { changedPaths, labels };
  const sectionConfig = loaded.config.conditionalPrBodySections ?? [];

  const resolved = resolveOperationalChecklist(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );

  const conditionalMarkdown = renderConditionalBodySectionsMarkdown(sectionInput, sectionConfig);
  const checklistMarkdown = renderOperationalChecklistMarkdown(
    changedPaths,
    loaded.config.prPolicy.operationalChecklist,
  );

  const markdown = [conditionalMarkdown, checklistMarkdown].filter(Boolean).join('\n\n');
  const format = getOptionalFlag(event.flags, 'format') ?? CLI_OUTPUT_FORMAT.MARKDOWN;
  const rawText = format === CLI_OUTPUT_FORMAT.JSON ? undefined : markdown;

  return createGovSuccess(
    'Rendered operational readiness checklist',
    {
      changedPaths,
      labels,
      domains: resolved.domains,
      conditionalSections: resolveConditionalBodySections(sectionInput, sectionConfig).map((rule) => rule.section),
      markdown,
    },
    HTTP_STATUS.OK,
    rawText,
  );
};
