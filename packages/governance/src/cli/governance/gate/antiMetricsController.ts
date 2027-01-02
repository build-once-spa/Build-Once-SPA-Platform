import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { AntiMetricsValidationError } from '#metrics/guardrails/antiMetricsConfig.ts';
import { evaluateAntiMetricsGuardrails } from '#metrics/guardrails/antiMetricsEvaluator.ts';
import { formatAntiMetricsReportMarkdown } from '#metrics/guardrails/antiMetricsFormatter.ts';
import { validateAntiMetricsInput } from '#metrics/guardrails/antiMetricsSchema.ts';
import { getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

const writeArtifact = (cwd: string, relOrAbs: string, content: string): void => {
  const full = path.resolve(cwd, relOrAbs);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

const parseMinPeriodsFlag = (raw: string | undefined): number | undefined => {
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AntiMetricsValidationError('--min-periods must be a positive integer (>= 1).');
  }
  return parsed;
};

const formatUsageFailure = (type: string, message: string): GovernanceCliResponse => ({
  ...createGovFailure(type, message, HTTP_STATUS.BAD_REQUEST),
  exitCode: 2,
});

/** Handles `build-once-gov anti-metrics-guardrails --input <file.json> [options]`. */
export const handleAntiMetricsGuardrails = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const inputFlag = getOptionalFlag(event.flags, 'input');
  if (!inputFlag) {
    return formatUsageFailure(
      'Usage Error',
      'Usage: build-once-gov anti-metrics-guardrails --input <path.json> [--format json|markdown] [--json <out.json>] [--md <out.md>] [--min-periods <n>] [--disabled]',
    );
  }

  const inputPath = path.resolve(event.cwd, inputFlag);
  if (!fs.existsSync(inputPath)) {
    return formatUsageFailure('Not Found', `Anti-metrics input file not found: ${inputFlag}`);
  }

  try {
    const rawJson: unknown = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
    const validated = validateAntiMetricsInput(rawJson);
    const minPeriods = parseMinPeriodsFlag(getOptionalFlag(event.flags, 'min-periods'));
    const disabled = event.flags['disabled'] === true;

    const report = evaluateAntiMetricsGuardrails({
      ...validated,
      config: {
        ...validated.config,
        ...(minPeriods !== undefined ? { minConsecutivePeriodsForLevelDecision: minPeriods } : {}),
        ...(disabled ? { enabled: false } : {}),
      },
    });

    const md = formatAntiMetricsReportMarkdown(report);
    const jsonOut = getOptionalFlag(event.flags, 'json');
    const mdOut = getOptionalFlag(event.flags, 'md');
    if (jsonOut) writeArtifact(event.cwd, jsonOut, `${JSON.stringify(report, null, 2)}\n`);
    if (mdOut) writeArtifact(event.cwd, mdOut, `${md}\n`);

    const rawText = getOptionalFlag(event.flags, 'format') === CLI_OUTPUT_FORMAT.JSON ? undefined : md;
    return report.ok
      ? createGovSuccess('Anti-metrics guardrails passed', report, HTTP_STATUS.OK, rawText)
      : createGovFailure(
        'Anti-Metrics Guardrail Violation',
        report.violations.map((v) => `[${v.code}] ${v.subject}: ${v.message}`).join('\n'),
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const type = err instanceof AntiMetricsValidationError ? 'Validation Error' : 'Invalid Input';
    return formatUsageFailure(type, message);
  }
};
