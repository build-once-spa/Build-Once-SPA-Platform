import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { runAuditRules } from '#auditRules/auditRulesEngine.ts';
import { formatAuditRulesMarkdown } from '#auditRules/proposalGenerator.ts';
import type { AuditRulesThresholds } from '#auditRules/types.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '#cli/core/flagUtils.ts';
import { GOV_CLI_FLAG } from '#cli/core/govCliFlagEnums.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

const buildThresholdsOverride = (flags: GovernanceCliEvent['flags']): Partial<AuditRulesThresholds> => {
  const maxActiveRules = getOptionalNumberFlag(flags, 'max-active-rules');
  const maxTotalRubricWords = getOptionalNumberFlag(flags, 'max-total-rubric-words');
  const maxSingleRubricWords = getOptionalNumberFlag(flags, 'max-single-rubric-words');
  const maxManifestBytes = getOptionalNumberFlag(flags, 'max-manifest-bytes');
  const maxUpdatesSinceLastAudit = getOptionalNumberFlag(flags, 'max-updates-since-last-audit');
  const requireAllExamplesRef = flags['no-require-all-examples-ref'] === true
    ? false
    : flags['require-all-examples-ref'] === 'false'
      ? false
      : undefined;

  return {
    ...(maxActiveRules === undefined ? {} : { maxActiveRules }),
    ...(maxTotalRubricWords === undefined ? {} : { maxTotalRubricWords }),
    ...(maxSingleRubricWords === undefined ? {} : { maxSingleRubricWords }),
    ...(maxManifestBytes === undefined ? {} : { maxManifestBytes }),
    ...(maxUpdatesSinceLastAudit === undefined ? {} : { maxUpdatesSinceLastAudit }),
    ...(requireAllExamplesRef === undefined ? {} : { requireAllExamplesRef }),
  };
};

/** Handles `build-once-gov audit-rules` for Goodhart & anti-ceremony rule auditing. */
export const handleAuditRules = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const flags = event.flags;
  const rootDir = getOptionalFlag(flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const manifestPath = getOptionalFlag(flags, 'manifest');
  const waiversPath = getOptionalFlag(flags, 'waivers');

  const proposalOut = getOptionalFlag(flags, 'proposal-out');
  const markdownOut = getOptionalFlag(flags, 'markdown-out');
  const updatesSinceLastAudit = getOptionalNumberFlag(flags, 'updates-since-last-audit');
  const failOnTrigger = Boolean(flags['fail-on-trigger']);
  const format = getOptionalFlag(flags, 'format');
  const asJson = Boolean(flags['json']) || format === CLI_OUTPUT_FORMAT.JSON;

  try {
    const report = await runAuditRules({
      rootDir,
      thresholds: buildThresholdsOverride(flags),
      failOnTrigger,
      ...(manifestPath === undefined ? {} : { manifestPath }),
      ...(waiversPath === undefined ? {} : { waiversPath }),
      ...(proposalOut === undefined ? {} : { proposalOut }),
      ...(markdownOut === undefined ? {} : { markdownOut }),
      ...(updatesSinceLastAudit === undefined ? {} : { updatesSinceLastAudit }),
    });

    const rawText = !asJson && format === 'markdown' ? formatAuditRulesMarkdown(report) : undefined;
    if (failOnTrigger && report.triggered) {
      const fired = report.triggers.filter((t) => t.triggered).map((t) => t.id).join(', ');
      return createGovFailure(
        'Goodhart Audit Triggered',
        `audit-rules triggered (${fired}); human-guarded review required.`,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      );
    }

    return createGovSuccess(
      report.triggered ? 'audit-rules completed with triggered signals' : 'audit-rules passed',
      report,
      HTTP_STATUS.OK,
      rawText,
    );
  } catch (err) {
    return createGovFailure(
      'Audit Rules Error',
      err instanceof Error ? err.message : String(err),
      HTTP_STATUS.BAD_REQUEST,
    );
  }
};
