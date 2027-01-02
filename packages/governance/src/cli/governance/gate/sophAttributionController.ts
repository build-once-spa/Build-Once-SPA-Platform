import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';
import { attributeSophistication } from '#metrics/sophAttribution.ts';
import { SophAttributionValidationError } from '#metrics/soph/sophConfig.ts';
import { formatSophAttributionCsv, formatSophAttributionMarkdown } from '#metrics/soph/sophFormatter.ts';
import { validateSophAttributionInput } from '#metrics/soph/sophSchema.ts';

const writeArtifact = (cwd: string, relOrAbs: string, content: string): void => {
  const full = path.resolve(cwd, relOrAbs);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

const formatUsageFailure = (type: string, message: string): GovernanceCliResponse => ({
  ...createGovFailure(type, message, HTTP_STATUS.BAD_REQUEST),
  exitCode: 2,
});

/** Handles `build-once-gov soph-attribution --input <file.json> [options]`. */
export const handleSophAttribution = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const inputFlag = getOptionalFlag(event.flags, 'input');
  if (!inputFlag) {
    return formatUsageFailure(
      'Usage Error',
      'Usage: build-once-gov soph-attribution --input <path.json> [--format json|markdown|csv] [--json <out.json>] [--md <out.md>] [--csv <out.csv>] [--fail-on-regression] [--disabled]',
    );
  }

  const inputPath = path.resolve(event.cwd, inputFlag);
  if (!fs.existsSync(inputPath)) {
    return formatUsageFailure('Not Found', `Sophistication attribution input file not found: ${inputFlag}`);
  }

  try {
    const rawJson: unknown = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
    const validated = validateSophAttributionInput(rawJson);
    const failOnNetRegression = event.flags['fail-on-regression'] === true ? true : undefined;
    const disabled = event.flags['disabled'] === true;

    const report = attributeSophistication({
      ...validated,
      config: {
        ...validated.config,
        ...(failOnNetRegression !== undefined ? { failOnNetRegression } : {}),
        ...(disabled ? { enabled: false } : {}),
      },
    });

    const md = formatSophAttributionMarkdown(report);
    const csv = formatSophAttributionCsv(report);
    const jsonOut = getOptionalFlag(event.flags, 'json');
    const mdOut = getOptionalFlag(event.flags, 'md');
    const csvOut = getOptionalFlag(event.flags, 'csv');

    if (jsonOut) writeArtifact(event.cwd, jsonOut, `${JSON.stringify(report, null, 2)}\n`);
    if (mdOut) writeArtifact(event.cwd, mdOut, `${md}\n`);
    if (csvOut) writeArtifact(event.cwd, csvOut, `${csv}\n`);

    const format = getOptionalFlag(event.flags, 'format');
    const rawText = format === CLI_OUTPUT_FORMAT.JSON ? undefined : format === 'csv' ? csv : md;

    return report.ok
      ? createGovSuccess('Sophistication attribution complete', report, HTTP_STATUS.OK, rawText)
      : createGovFailure(
        'Sophistication Regression',
        `Net sophistication delta (${report.totals.netSophDelta}) is negative for scope "${report.scope}".`,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const type = err instanceof SophAttributionValidationError ? `Validation Error (${err.code})` : 'Invalid Input';
    return formatUsageFailure(type, message);
  }
};
