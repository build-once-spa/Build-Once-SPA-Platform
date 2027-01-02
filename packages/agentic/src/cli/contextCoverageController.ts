import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { evaluateContextCoverage, formatContextCoverageReport } from '@build-once-spa/governance/context';
import type { ContextCoverageSettings } from '../context/types.ts';
import { createErr, createOk } from './contextControllerHelpers.ts';
import type { AgenticCliResponse } from './types.ts';

/** Handles `context check-coverage` with deterministic exit codes (0 clean, 1 findings, 2 config error). */
export const handleContextCoverageCommand = (
  rootDir: string,
  coverageSettings: ContextCoverageSettings | null,
  text: (value: string) => string | undefined,
): AgenticCliResponse => {
  if (coverageSettings === null) {
    return createErr('aiContext.coverage not configured; add { sourceDirs, archives }.', HTTP_STATUS.BAD_REQUEST, 2);
  }
  if (coverageSettings.sourceDirs.length === 0 || coverageSettings.archives.length === 0) {
    return createErr('aiContext.coverage requires non-empty sourceDirs and archives.', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const coverage = evaluateContextCoverage(rootDir, coverageSettings);
  const raw = text(formatContextCoverageReport(coverage));
  if (coverage.ok) return createOk('Context coverage check passed', coverage, raw);

  const failure = createErr('Context coverage check failed', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, coverage);
  return raw === undefined ? failure : { ...failure, rawText: raw };
};
