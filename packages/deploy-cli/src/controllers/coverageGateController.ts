import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const splitCsvFlag = (value: string | undefined): string[] => {
  if (!value) return [];

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const parseNumericFlag = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
};

export const coverageGateController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const testFiles = splitCsvFlag(getOptionalFlag(event.flags, 'tests'));
  if (testFiles.length === 0) {
    return createFailedResponse(
      'Missing Flag',
      'coverage-gate requires --tests <glob1,glob2>.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const cwd = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.ROOT) ?? event.cwd;
  const includes = splitCsvFlag(getOptionalFlag(event.flags, 'include'));
  const customExcludes = splitCsvFlag(getOptionalFlag(event.flags, 'exclude'));
  const excludes = customExcludes.length > 0 ? customExcludes : ['**/__tests__/**'];

  const report = event.dependencies.runCoverageGate({
    cwd,
    minLines: parseNumericFlag(getOptionalFlag(event.flags, 'min-lines'), 80),
    minBranches: parseNumericFlag(getOptionalFlag(event.flags, 'min-branches'), 75),
    minFuncs: parseNumericFlag(getOptionalFlag(event.flags, 'min-funcs'), 80),
    includes,
    excludes,
    testFiles,
  });

  if (!report.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'Coverage Gate Failed',
        message: `Coverage safety floor failed: ${report.failures.join('; ')}`,
        data: report,
      },
    };
  }

  return createSuccessfulResponse('Coverage safety floor passed', report, HTTP_STATUS.OK);
};
