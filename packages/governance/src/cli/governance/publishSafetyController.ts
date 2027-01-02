import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { runPublishSafetyAudit, type PublishSafetyAuditReport } from '#validators/index.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const formatPublishSafetyMarkdown = (report: PublishSafetyAuditReport): string => {
  const lines = [
    `## Publish Safety Audit (${report.strict ? 'strict' : 'standard'})`,
    `- **Files scanned:** ${report.filesScanned}`,
    `- **Errors:** ${report.errorCount}`,
    `- **Warnings:** ${report.warningCount}`,
  ];
  for (const f of report.findings.slice(0, 25)) {
    lines.push(`- [${f.severity}] ${f.file}${f.line ? `:${f.line}` : ''}: ${f.message}`);
  }
  return lines.join('\n');
};

/** Handles `build-once-gov audit-publish-safety` checking tracked files for secrets, paths, and forbidden files. */
export const handleAuditPublishSafety = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const strict = Boolean(event.flags['strict']);
  const explicitTerms = getCsvFlag(event.flags, 'forbidden-terms');
  const allowlistFiles = getCsvFlag(event.flags, 'allowlist');

  let configTerms: readonly string[] = [];
  if (!explicitTerms) {
    try {
      const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
      configTerms = loaded.config.repoHygiene.forbiddenDescriptionTerms;
    } catch {
      configTerms = [];
    }
  }

  const forbiddenTerms = explicitTerms ?? configTerms;
  const auditFn = event.services.runPublishSafetyAudit ?? runPublishSafetyAudit;

  try {
    const report = auditFn({
      rootDir,
      strict,
      forbiddenTerms,
      ...(allowlistFiles === undefined ? {} : { allowlistFiles }),
    });
    const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
    const rawText = format === 'markdown' ? formatPublishSafetyMarkdown(report) : undefined;

    if (!report.ok) {
      return createGovFailure(
        'Publish Safety Violation',
        `Detected ${report.findings.length} publish-safety finding(s) across ${report.filesScanned} file(s).`,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      );
    }

    return createGovSuccess(
      `Publish safety clean across ${report.filesScanned} file(s)`,
      report,
      HTTP_STATUS.OK,
      rawText,
    );
  } catch (err) {
    return createGovFailure('Publish Safety Audit Error', err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST);
  }
};
